import { env } from '../config/env.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { buildInitialDemoMatch, getTeamSquad } from '../utils/demoMatchData.js';
import { matchEvents } from '../utils/eventBus.js';
import { ensureDemoMatch, getMatchOrThrow } from './matchService.js';
import { applyDeliveryToMatch } from './scoringEngine.js';

// Per-match promise queue prevents race conditions when an admin calls /simulate
// at the exact same moment the automatic demo timer ticks.
const matchLocks = new Map();

const withMatchLock = async (matchId, fn) => {
  const prev = matchLocks.get(matchId) ?? Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  matchLocks.set(matchId, prev.then(() => next));

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (matchLocks.get(matchId) === next) {
      matchLocks.delete(matchId);
    }
  }
};

const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

/**
 * Generates a realistic weighted T10/T20 delivery.
 */
export const generateRandomDelivery = () => {
  const roll = Math.random() * 100;

  if (roll < 26) return { runsOffBat: 0 };
  if (roll < 56) return { runsOffBat: 1 };
  if (roll < 66) return { runsOffBat: 2 };
  if (roll < 68) return { runsOffBat: 3 };
  if (roll < 82) return { runsOffBat: 4 };
  if (roll < 88) return { runsOffBat: 6 };
  if (roll < 92) {
    return { extraType: 'wide', extraRuns: Math.random() < 0.2 ? 1 : 0 };
  }
  if (roll < 94) {
    return {
      extraType: 'noball',
      runsOffBat: pickRandom([0, 1, 2, 4]),
    };
  }
  if (roll < 96) {
    return {
      extraType: Math.random() < 0.5 ? 'bye' : 'legbye',
      extraRuns: Math.random() < 0.8 ? 1 : 2,
    };
  }

  return {
    isWicket: true,
    wicketType: pickRandom(['caught', 'caught', 'bowled', 'lbw', 'runout', 'stumped']),
  };
};

const hasExplicitDeliveryInput = (input = {}) =>
  input.runsOffBat !== undefined ||
  input.extraType !== undefined ||
  input.extraRuns !== undefined ||
  input.isWicket !== undefined ||
  input.wicketType !== undefined;

const buildResetPayload = (existingMatch) => {
  const nextCycle = (existingMatch.cycleCount ?? 0) + 1;

  if (existingMatch.matchId === env.demoMatchId) {
    const fresh = buildInitialDemoMatch(nextCycle);
    // CRITICAL: Never reset lastSeq! Sequence numbers must keep increasing continuously
    // across match loops so reconnecting clients never miss or collide on seq numbers.
    fresh.lastSeq = existingMatch.lastSeq;
    fresh.lastBallAt = existingMatch.lastBallAt;
    return fresh;
  }

  const battingSquad = getTeamSquad(existingMatch.teams.teamA.name);
  const bowlingSquad = getTeamSquad(existingMatch.teams.teamB.name);

  return {
    status: 'live',
    innings: 1,
    battingTeam: battingSquad.name,
    bowlingTeam: bowlingSquad.name,
    target: null,
    score: {
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      extras: { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 },
    },
    firstInningsScore: {
      battingTeam: null,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
    },
    currentPlayers: {
      striker: battingSquad.batters[0],
      nonStriker: battingSquad.batters[1],
      bowler: bowlingSquad.bowlers[0],
    },
    battingCard: [
      { name: battingSquad.batters[0], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissal: '' },
      { name: battingSquad.batters[1], runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false, dismissal: '' },
    ],
    bowlingCard: [
      { name: bowlingSquad.bowlers[0], legalBalls: 0, overs: '0.0', runsConceded: 0, wickets: 0 },
    ],
    overSummaries: [],
    result: null,
    cycleCount: nextCycle,
    lastSeq: existingMatch.lastSeq,
  };
};

const resetMatchInternal = async (matchId) => {
  const match = await getMatchOrThrow(matchId);
  const payload = buildResetPayload(match.toObject());
  const updated = await Match.findOneAndUpdate(
    { matchId: match.matchId },
    { $set: payload },
    { returnDocument: 'after' }
  );

  matchEvents.emit('match:reset', { match: updated.toSummary() });
  return {
    action: 'reset',
    match: updated.toSummary(),
    ball: null,
    events: { matchReset: true },
  };
};

export const simulateNextBall = async (
  matchId,
  input = {},
  { autoLoop = false } = {}
) => {
  const normalizedId = String(matchId).trim().toLowerCase();

  return withMatchLock(normalizedId, async () => {
    if (input.action === 'reset') {
      return resetMatchInternal(normalizedId);
    }

    let match = await Match.findOne({ matchId: normalizedId });
    if (!match) {
      if (normalizedId === env.demoMatchId) {
        match = await ensureDemoMatch();
      } else {
        throw ApiError.notFound(`Match "${normalizedId}" not found`);
      }
    }

    // Automatically loop completed demo match into a fresh cycle while preserving lastSeq
    let workingMatchObj = match.toObject();
    let restartedCycle = false;

    if (workingMatchObj.status === 'completed') {
      if (autoLoop || normalizedId === env.demoMatchId) {
        const resetPayload = buildResetPayload(workingMatchObj);
        const resetDoc = await Match.findOneAndUpdate(
          { matchId: normalizedId },
          { $set: resetPayload },
          { returnDocument: 'after' }
        );
        workingMatchObj = resetDoc.toObject();
        restartedCycle = true;
        matchEvents.emit('match:reset', { match: resetDoc.toSummary() });
      } else {
        throw ApiError.conflict(
          'Match is completed. Pass { "action": "reset" } to start a new cycle.'
        );
      }
    }

    const deliveryInput = hasExplicitDeliveryInput(input)
      ? input
      : generateRandomDelivery();

    const { ballPayload, nextMatchState, events } = applyDeliveryToMatch(
      workingMatchObj,
      deliveryInput
    );

    // Persist Ball FIRST so a failed DB write never advances Match.lastSeq
    const savedBall = await Ball.create(ballPayload);

    const { _id, __v, createdAt, updatedAt, ...matchUpdate } = nextMatchState;
    const savedMatch = await Match.findOneAndUpdate(
      { matchId: normalizedId },
      { $set: matchUpdate },
      { returnDocument: 'after' }
    );

    const matchSummary = savedMatch.toSummary();
    const ballObject = savedBall.toObject();

    // Non-blocking event emission for Socket.IO (Phase 6), Predictions (Phase 8), AI Commentary (Phase 10)
    matchEvents.emit('ball', {
      match: matchSummary,
      ball: ballObject,
      events: { ...events, restartedCycle },
    });

    return {
      action: 'ball',
      match: matchSummary,
      ball: ballObject,
      events: { ...events, restartedCycle },
    };
  });
};

// Automatic demo match loop state
let simulatorTimer = null;
let simulatorRunning = false;

const scheduleNextTick = () => {
  if (!simulatorRunning) return;

  simulatorTimer = setTimeout(async () => {
    try {
      const result = await simulateNextBall(env.demoMatchId, {}, { autoLoop: true });
      const { ball, match, events } = result;
      const suffix = events.matchCompleted
        ? ` | RESULT: ${match.result}`
        : events.inningsCompleted
          ? ` | INNINGS BREAK (Target ${match.target})`
          : '';
      console.log(
        `🏏 [demo] seq=${ball.seq} ${ball.label} ${ball.displayToken} -> ${match.battingTeam} ${match.score.runs}/${match.score.wickets} (${match.score.overs})${suffix}`
      );
    } catch (err) {
      console.error(`❌ Demo simulator tick failed: ${err.message}`);
    } finally {
      scheduleNextTick();
    }
  }, env.simulatorIntervalMs);

  // Avoid keeping Node alive solely for the timer during shutdown
  simulatorTimer.unref?.();
};

export const startDemoSimulator = async () => {
  if (simulatorRunning) return false;

  await ensureDemoMatch();
  simulatorRunning = true;
  console.log(
    `⏱️  Demo match simulator started for "${env.demoMatchId}" (every ${env.simulatorIntervalMs}ms)`
  );
  scheduleNextTick();
  return true;
};

export const stopDemoSimulator = () => {
  simulatorRunning = false;
  if (simulatorTimer) {
    clearTimeout(simulatorTimer);
    simulatorTimer = null;
    console.log('🛑 Demo match simulator stopped.');
  }
};

export const isSimulatorRunning = () => simulatorRunning;
