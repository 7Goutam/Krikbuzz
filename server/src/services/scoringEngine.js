import { ApiError } from '../utils/ApiError.js';
import { getTeamSquad } from '../utils/demoMatchData.js';

export const EXTRA_TYPES = ['none', 'wide', 'noball', 'bye', 'legbye'];
export const WICKET_TYPES = [
  'none',
  'bowled',
  'caught',
  'lbw',
  'runout',
  'stumped',
  'hitwicket',
];

const WIDE_VALID_WICKETS = new Set(['stumped', 'runout', 'hitwicket']);
const NOBALL_VALID_WICKETS = new Set(['runout']);

export const formatOvers = (legalBalls) => {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safeBalls / 6)}.${safeBalls % 6}`;
};

export const calculateRunRate = (runs, legalBalls) => {
  if (legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
};

export const calculateRequiredRunRate = (target, runs, legalBalls, totalOvers) => {
  if (target === null || target === undefined) return null;
  const remainingBalls = Math.max(0, totalOvers * 6 - legalBalls);
  if (remainingBalls === 0) return null;
  const runsNeeded = Math.max(0, target - runs);
  return Number(((runsNeeded / remainingBalls) * 6).toFixed(2));
};

export const calculateBallOutcome = (input = {}) => {
  const extraType = input.extraType ?? 'none';
  if (!EXTRA_TYPES.includes(extraType)) {
    throw ApiError.badRequest(`Invalid extraType: ${extraType}`);
  }

  let runsOffBat = Number(input.runsOffBat ?? 0);
  let extraRuns = Number(input.extraRuns ?? 0);
  const isWicket = Boolean(input.isWicket);
  const wicketType = isWicket ? (input.wicketType ?? 'caught') : 'none';

  if (
    !Number.isInteger(runsOffBat) ||
    runsOffBat < 0 ||
    runsOffBat > 6 ||
    !Number.isInteger(extraRuns) ||
    extraRuns < 0 ||
    extraRuns > 6
  ) {
    throw ApiError.badRequest('runsOffBat and extraRuns must be integers between 0 and 6');
  }

  if (isWicket && !WICKET_TYPES.includes(wicketType)) {
    throw ApiError.badRequest(`Invalid wicketType: ${wicketType}`);
  }
  if (isWicket && wicketType === 'none') {
    throw ApiError.badRequest('wicketType is required when isWicket is true');
  }

  let isLegalDelivery = true;
  let penaltyRuns = 0;
  let batterBallFaced = true;
  let bowlerRunsConceded = 0;
  let extrasAdded = { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 };
  let runsForStrikeRotation = 0;

  if (extraType === 'none') {
    extraRuns = 0;
    bowlerRunsConceded = runsOffBat;
    runsForStrikeRotation = runsOffBat;
  } else if (extraType === 'wide') {
    if (isWicket && !WIDE_VALID_WICKETS.has(wicketType)) {
      throw ApiError.badRequest(
        `Wicket type "${wicketType}" cannot occur off a wide delivery`
      );
    }
    isLegalDelivery = false;
    batterBallFaced = false;
    runsOffBat = 0;
    penaltyRuns = 1;
    const totalWide = penaltyRuns + extraRuns;
    extrasAdded.wides = totalWide;
    extrasAdded.total = totalWide;
    bowlerRunsConceded = totalWide;
    runsForStrikeRotation = extraRuns;
  } else if (extraType === 'noball') {
    if (isWicket && !NOBALL_VALID_WICKETS.has(wicketType)) {
      throw ApiError.badRequest(
        `Wicket type "${wicketType}" cannot occur off a no-ball`
      );
    }
    isLegalDelivery = false;
    batterBallFaced = true;
    penaltyRuns = 1;
    extrasAdded.noballs = penaltyRuns;
    extrasAdded.byes = extraRuns;
    extrasAdded.total = penaltyRuns + extraRuns;
    // Bowler is charged the no-ball penalty + bat runs (not byes/leg-byes)
    bowlerRunsConceded = penaltyRuns + runsOffBat;
    runsForStrikeRotation = runsOffBat + extraRuns;
  } else if (extraType === 'bye') {
    if (extraRuns < 1) {
      throw ApiError.badRequest('extraRuns must be at least 1 for a bye');
    }
    runsOffBat = 0;
    extrasAdded.byes = extraRuns;
    extrasAdded.total = extraRuns;
    bowlerRunsConceded = 0;
    runsForStrikeRotation = extraRuns;
  } else if (extraType === 'legbye') {
    if (extraRuns < 1) {
      throw ApiError.badRequest('extraRuns must be at least 1 for a leg-bye');
    }
    runsOffBat = 0;
    extrasAdded.legbyes = extraRuns;
    extrasAdded.total = extraRuns;
    bowlerRunsConceded = 0;
    runsForStrikeRotation = extraRuns;
  }

  const totalRuns = runsOffBat + penaltyRuns + extraRuns;
  const isBoundary =
    (extraType === 'none' || extraType === 'noball') &&
    (runsOffBat === 4 || runsOffBat === 6);
  const bowlerWicketCredit = isWicket && wicketType !== 'runout';

  return {
    runsOffBat,
    extraType,
    extraRuns,
    penaltyRuns,
    totalRuns,
    isLegalDelivery,
    isBoundary,
    isWicket,
    wicketType,
    batterBallFaced,
    bowlerRunsConceded,
    bowlerWicketCredit,
    extrasAdded,
    shouldRotateForRuns: runsForStrikeRotation % 2 === 1,
  };
};

export const buildDisplayToken = (outcome) => {
  if (outcome.isWicket) {
    if (outcome.extraType === 'wide') return 'WD+W';
    if (outcome.extraType === 'noball') return 'NB+W';
    return outcome.totalRuns > 0 ? `${outcome.totalRuns}+W` : 'W';
  }
  if (outcome.extraType === 'wide') {
    return outcome.extraRuns > 0 ? `WD+${outcome.extraRuns}` : 'WD';
  }
  if (outcome.extraType === 'noball') {
    const extra = outcome.runsOffBat + outcome.extraRuns;
    return extra > 0 ? `NB+${extra}` : 'NB';
  }
  if (outcome.extraType === 'bye') return `B${outcome.extraRuns}`;
  if (outcome.extraType === 'legbye') return `LB${outcome.extraRuns}`;
  return String(outcome.runsOffBat);
};

export const buildFallbackCommentary = ({ batter, bowler, outcome, dismissedBatter }) => {
  if (outcome.isWicket) {
    const who = dismissedBatter || batter;
    const phrases = {
      bowled: `OUT! ${bowler} crashes through the gate and bowls ${who}!`,
      caught: `OUT! ${who} finds the fielder! Big wicket for ${bowler}.`,
      lbw: `OUT! Dead in front — ${bowler} traps ${who} LBW!`,
      runout: `OUT! Direct hit and ${who} is short of the crease — run out!`,
      stumped: `OUT! ${who} steps out, misses, and the keeper whips off the bails!`,
      hitwicket: `OUT! Oh no, ${who} disturbs the stumps — hit wicket!`,
    };
    return phrases[outcome.wicketType] || `OUT! ${who} departs.`;
  }

  if (outcome.extraType === 'wide') {
    return outcome.extraRuns > 0
      ? `Wide ball from ${bowler} and they sneak ${outcome.extraRuns} extra run(s).`
      : `Wide! ${bowler} strays outside the line.`;
  }

  if (outcome.extraType === 'noball') {
    return outcome.runsOffBat > 0
      ? `No-ball! ${batter} punishes it for ${outcome.runsOffBat} off the bat — free hit coming up!`
      : `No-ball overstepped by ${bowler}. Extra run conceded.`;
  }

  if (outcome.extraType === 'bye') {
    return `Missed by bat and keeper — ${outcome.extraRuns} bye(s) taken.`;
  }

  if (outcome.extraType === 'legbye') {
    return `Clips the pad off ${bowler} — ${outcome.extraRuns} leg-bye(s).`;
  }

  switch (outcome.runsOffBat) {
    case 0:
      return `Dot ball. Good tight line from ${bowler} to ${batter}.`;
    case 1:
      return `${batter} works it away cleanly for a single.`;
    case 2:
      return `Placed into the gap by ${batter} — sharp running for two.`;
    case 3:
      return `Great placement by ${batter}, they sprint back for three!`;
    case 4:
      return `FOUR! ${batter} drives ${bowler} crisply to the rope!`;
    case 6:
      return `SIX! Massive strike from ${batter}, launched deep into the stands!`;
    default:
      return `${outcome.runsOffBat} run(s) scored by ${batter}.`;
  }
};

const ensureBatterEntry = (battingCard, name) => {
  let entry = battingCard.find((b) => b.name === name);
  if (!entry) {
    entry = {
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: '',
    };
    battingCard.push(entry);
  }
  return entry;
};

const ensureBowlerEntry = (bowlingCard, name) => {
  let entry = bowlingCard.find((b) => b.name === name);
  if (!entry) {
    entry = {
      name,
      legalBalls: 0,
      overs: '0.0',
      runsConceded: 0,
      wickets: 0,
    };
    bowlingCard.push(entry);
  }
  return entry;
};

const getNextBatter = (battingSquad, battingCard) => {
  const alreadyBatted = new Set(battingCard.map((b) => b.name));
  return battingSquad.batters.find((name) => !alreadyBatted.has(name)) || null;
};

const getNextBowler = (bowlingSquad, currentBowler) => {
  const list = bowlingSquad.bowlers;
  const idx = list.indexOf(currentBowler);
  return list[(idx + 1) % list.length] || currentBowler;
};

/**
 * Transitions a match snapshot cleanly from innings_break to innings 2.
 */
export const startSecondInnings = (matchState) => {
  const state = structuredClone(matchState);
  if (state.innings !== 1) return state;

  const newBattingTeam = state.bowlingTeam;
  const newBowlingTeam = state.battingTeam;
  const battingSquad = getTeamSquad(newBattingTeam);
  const bowlingSquad = getTeamSquad(newBowlingTeam);

  state.innings = 2;
  state.status = 'live';
  state.battingTeam = newBattingTeam;
  state.bowlingTeam = newBowlingTeam;
  state.score = {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 },
  };
  state.currentPlayers = {
    striker: battingSquad.batters[0],
    nonStriker: battingSquad.batters[1],
    bowler: bowlingSquad.bowlers[0],
  };
  state.battingCard = [
    {
      name: battingSquad.batters[0],
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: '',
    },
    {
      name: battingSquad.batters[1],
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: '',
    },
  ];
  state.bowlingCard = [
    {
      name: bowlingSquad.bowlers[0],
      legalBalls: 0,
      overs: '0.0',
      runsConceded: 0,
      wickets: 0,
    },
  ];

  return state;
};

/**
 * Pure cricket scoring engine.
 * Applies one delivery to a plain match state object and returns the persisted Ball payload,
 * updated match state, and lifecycle events without mutating the input object.
 */
export const applyDeliveryToMatch = (matchState, deliveryInput = {}) => {
  const state = structuredClone(matchState);

  if (state.status === 'completed') {
    throw ApiError.conflict('Cannot record a delivery for a completed match');
  }

  // If currently in innings break, seamlessly begin the 2nd innings first
  const workingState =
    state.status === 'innings_break' ? startSecondInnings(state) : state;

  const outcome = calculateBallOutcome(deliveryInput);
  const battingSquad = getTeamSquad(workingState.battingTeam);
  const bowlingSquad = getTeamSquad(workingState.bowlingTeam);

  const prevLegalBalls = workingState.score.legalBalls;
  const overIndex = Math.floor(prevLegalBalls / 6); // 0-indexed over before delivery
  const overNumber = overIndex + 1; // 1-indexed over for UI & predictions
  const ballInOverBefore = prevLegalBalls % 6;

  const batterName = workingState.currentPlayers.striker;
  const nonStrikerName = workingState.currentPlayers.nonStriker;
  const bowlerName = workingState.currentPlayers.bowler;

  const dismissedBatter = outcome.isWicket
    ? deliveryInput.dismissedBatter === nonStrikerName &&
      outcome.wicketType === 'runout'
      ? nonStrikerName
      : batterName
    : null;

  // Update match totals
  workingState.score.runs += outcome.totalRuns;
  if (outcome.isWicket) {
    workingState.score.wickets = Math.min(10, workingState.score.wickets + 1);
  }
  if (outcome.isLegalDelivery) {
    workingState.score.legalBalls += 1;
  }

  workingState.score.extras.wides += outcome.extrasAdded.wides;
  workingState.score.extras.noballs += outcome.extrasAdded.noballs;
  workingState.score.extras.byes += outcome.extrasAdded.byes;
  workingState.score.extras.legbyes += outcome.extrasAdded.legbyes;
  workingState.score.extras.total += outcome.extrasAdded.total;

  workingState.score.overs = formatOvers(workingState.score.legalBalls);
  workingState.score.runRate = calculateRunRate(
    workingState.score.runs,
    workingState.score.legalBalls
  );

  // Update batter stats
  const batterStat = ensureBatterEntry(workingState.battingCard, batterName);
  ensureBatterEntry(workingState.battingCard, nonStrikerName);
  batterStat.runs += outcome.runsOffBat;
  if (outcome.batterBallFaced) {
    batterStat.balls += 1;
  }
  if (outcome.isBoundary && outcome.runsOffBat === 4) batterStat.fours += 1;
  if (outcome.isBoundary && outcome.runsOffBat === 6) batterStat.sixes += 1;

  if (outcome.isWicket && dismissedBatter) {
    const outStat = ensureBatterEntry(workingState.battingCard, dismissedBatter);
    outStat.isOut = true;
    outStat.dismissal =
      outcome.wicketType === 'runout'
        ? 'run out'
        : `${outcome.wicketType} b ${bowlerName}`;
  }

  // Update bowler stats
  const bowlerStat = ensureBowlerEntry(workingState.bowlingCard, bowlerName);
  if (outcome.isLegalDelivery) {
    bowlerStat.legalBalls += 1;
    bowlerStat.overs = formatOvers(bowlerStat.legalBalls);
  }
  bowlerStat.runsConceded += outcome.bowlerRunsConceded;
  if (outcome.bowlerWicketCredit) {
    bowlerStat.wickets += 1;
  }

  // Update over summary bucket (used for prediction locking/scoring)
  let overSummary = workingState.overSummaries.find(
    (s) => s.innings === workingState.innings && s.overNumber === overNumber
  );
  if (!overSummary) {
    overSummary = {
      innings: workingState.innings,
      overNumber,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      completed: false,
    };
    workingState.overSummaries.push(overSummary);
  }
  overSummary.runs += outcome.totalRuns;
  if (outcome.isWicket) overSummary.wickets += 1;
  if (outcome.isLegalDelivery) overSummary.legalBalls += 1;

  const overCompleted = outcome.isLegalDelivery && overSummary.legalBalls === 6;
  if (overCompleted) {
    overSummary.completed = true;
  }

  // Compute next ball sequence and display metadata
  const seq = (workingState.lastSeq ?? 0) + 1;
  workingState.lastSeq = seq;
  const ballInOverAfter = outcome.isLegalDelivery
    ? ballInOverBefore + 1
    : ballInOverBefore;
  const label = `${overIndex}.${outcome.isLegalDelivery ? ballInOverAfter : ballInOverBefore + 1}`;
  const displayToken = buildDisplayToken(outcome);
  const now = new Date();
  workingState.lastBallAt = now;

  // Check innings / match completion
  const maxBalls = workingState.totalOvers * 6;
  const allOut = workingState.score.wickets >= 10;
  const oversFinished = workingState.score.legalBalls >= maxBalls;
  const targetChased =
    workingState.innings === 2 &&
    workingState.target !== null &&
    workingState.score.runs >= workingState.target;

  let inningsCompleted = false;
  let matchCompleted = false;

  if (workingState.innings === 1 && (allOut || oversFinished)) {
    inningsCompleted = true;
    overSummary.completed = true;
    workingState.firstInningsScore = {
      battingTeam: workingState.battingTeam,
      runs: workingState.score.runs,
      wickets: workingState.score.wickets,
      legalBalls: workingState.score.legalBalls,
      overs: workingState.score.overs,
      runRate: workingState.score.runRate,
    };
    workingState.target = workingState.score.runs + 1;
    workingState.status = 'innings_break';
  } else if (workingState.innings === 2 && (targetChased || allOut || oversFinished)) {
    inningsCompleted = true;
    matchCompleted = true;
    overSummary.completed = true;
    workingState.status = 'completed';

    if (targetChased) {
      const wicketsLeft = 10 - workingState.score.wickets;
      workingState.result = `${workingState.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
    } else if (workingState.score.runs === workingState.target - 1) {
      workingState.result = 'Match tied';
    } else {
      const runsMargin = workingState.target - 1 - workingState.score.runs;
      workingState.result = `${workingState.bowlingTeam} won by ${runsMargin} run${runsMargin === 1 ? '' : 's'}`;
    }
  } else {
    // Rotate strike for odd runs physically run
    if (outcome.shouldRotateForRuns) {
      const tmp = workingState.currentPlayers.striker;
      workingState.currentPlayers.striker =
        workingState.currentPlayers.nonStriker;
      workingState.currentPlayers.nonStriker = tmp;
    }

    // Bring in next batter if wicket fell
    if (outcome.isWicket && dismissedBatter) {
      const nextBatter = getNextBatter(battingSquad, workingState.battingCard);
      if (nextBatter) {
        ensureBatterEntry(workingState.battingCard, nextBatter);
        if (workingState.currentPlayers.striker === dismissedBatter) {
          workingState.currentPlayers.striker = nextBatter;
        } else if (workingState.currentPlayers.nonStriker === dismissedBatter) {
          workingState.currentPlayers.nonStriker = nextBatter;
        }
      }
    }

    // End of over: flip strike again and switch bowler
    if (overCompleted) {
      const tmp = workingState.currentPlayers.striker;
      workingState.currentPlayers.striker =
        workingState.currentPlayers.nonStriker;
      workingState.currentPlayers.nonStriker = tmp;

      const nextBowler = getNextBowler(
        bowlingSquad,
        workingState.currentPlayers.bowler
      );
      workingState.currentPlayers.bowler = nextBowler;
      ensureBowlerEntry(workingState.bowlingCard, nextBowler);
    }
  }

  const commentary =
    deliveryInput.commentary ||
    buildFallbackCommentary({
      batter: batterName,
      bowler: bowlerName,
      outcome,
      dismissedBatter,
    });

  const ballPayload = {
    matchId: workingState.matchId,
    seq,
    innings: workingState.innings,
    over: overIndex,
    overNumber,
    ballInOver: ballInOverAfter,
    label,
    batter: batterName,
    nonStriker: nonStrikerName,
    bowler: bowlerName,
    runsOffBat: outcome.runsOffBat,
    extraType: outcome.extraType,
    extraRuns: outcome.extraRuns,
    totalRuns: outcome.totalRuns,
    isLegalDelivery: outcome.isLegalDelivery,
    isBoundary: outcome.isBoundary,
    isWicket: outcome.isWicket,
    wicketType: outcome.wicketType,
    dismissedBatter,
    displayToken,
    commentary,
    aiCommentary: null,
    aiCommentaryStatus: 'pending',
    scoreSnapshot: {
      runs: workingState.score.runs,
      wickets: workingState.score.wickets,
      legalBalls: workingState.score.legalBalls,
      overs: workingState.score.overs,
      runRate: workingState.score.runRate,
    },
    timestamp: now,
  };

  return {
    ballPayload,
    nextMatchState: workingState,
    events: {
      overCompleted,
      completedOverNumber: overCompleted || inningsCompleted ? overNumber : null,
      completedOverRuns: overCompleted || inningsCompleted ? overSummary.runs : null,
      completedOverInnings: workingState.innings,
      inningsCompleted,
      matchCompleted,
    },
  };
};
