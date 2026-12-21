import { Prediction } from '../models/Prediction.js';
import { ApiError } from '../utils/ApiError.js';
import { matchEvents } from '../utils/eventBus.js';
import { getMatchOrThrow } from './matchService.js';

/**
 * Scoring rubric:
 * Exact match: 10 pts | Off by 1: 6 pts | Off by 2: 4 pts | Off by 3: 2 pts | Else: 0 pts
 */
export const calculatePredictionPoints = (predictedRuns, actualRuns) => {
  const diff = Math.abs(predictedRuns - actualRuns);
  if (diff === 0) return 10;
  if (diff === 1) return 6;
  if (diff === 2) return 4;
  if (diff === 3) return 2;
  return 0;
};

/**
 * Determines which over is currently open for fan predictions (server authoritative!).
 */
export const getOpenPredictionWindow = (match) => {
  if (!match) {
    return { open: false, reason: 'Match not available' };
  }

  if (match.status === 'completed') {
    return { open: false, reason: 'Match is completed' };
  }

  if (match.status === 'innings_break') {
    return {
      open: true,
      cycleCount: match.cycleCount ?? 0,
      innings: 2,
      targetOver: 1,
      lockedBeforeOver: 1,
    };
  }

  const legalBalls = match.score?.legalBalls ?? 0;
  const totalOvers = match.totalOvers ?? 10;

  if (legalBalls === 0) {
    return {
      open: true,
      cycleCount: match.cycleCount ?? 0,
      innings: match.innings,
      targetOver: 1,
      lockedBeforeOver: 1,
    };
  }

  const currentOver = Math.floor(legalBalls / 6) + 1;
  const nextOver = currentOver + 1;

  if (nextOver > totalOvers) {
    return {
      open: false,
      reason: 'Final over in progress — predictions closed for this innings',
      cycleCount: match.cycleCount ?? 0,
      innings: match.innings,
    };
  }

  return {
    open: true,
    cycleCount: match.cycleCount ?? 0,
    innings: match.innings,
    targetOver: nextOver,
    lockedBeforeOver: nextOver,
  };
};

export const submitPrediction = async ({ matchId, user, predictedRuns, targetOver, innings }) => {
  const match = await getMatchOrThrow(matchId);
  const openWindow = getOpenPredictionWindow(match);

  if (!openWindow.open) {
    throw ApiError.conflict(openWindow.reason || 'Predictions are currently closed');
  }

  const chosenInnings = innings ?? openWindow.innings;
  const chosenOver = targetOver ?? openWindow.targetOver;

  if (chosenInnings !== openWindow.innings) {
    throw ApiError.conflict(
      `Predictions are only open for Innings ${openWindow.innings} right now`
    );
  }

  if (chosenOver > match.totalOvers) {
    throw ApiError.badRequest(
      `targetOver cannot exceed match length (${match.totalOvers} overs)`
    );
  }

  if (chosenOver < openWindow.targetOver) {
    throw ApiError.conflict(
      `Predictions for Innings ${chosenInnings} Over ${chosenOver} are locked because that over has already started`
    );
  }

  const cycleCount = openWindow.cycleCount;

  const existing = await Prediction.findOne({
    matchId: match.matchId,
    cycleCount,
    userId: user.id,
    innings: chosenInnings,
    targetOver: chosenOver,
  }).lean();

  if (existing) {
    throw ApiError.conflict(
      `You already predicted ${existing.predictedRuns} runs for Innings ${chosenInnings} Over ${chosenOver}`
    );
  }

  const prediction = await Prediction.create({
    matchId: match.matchId,
    cycleCount,
    userId: user.id,
    userName: user.name,
    innings: chosenInnings,
    targetOver: chosenOver,
    predictedRuns,
    status: 'pending',
  });

  return {
    prediction: prediction.toObject(),
    openWindow,
  };
};

export const getMatchLeaderboard = async (matchId, limit = 20) => {
  const match = await getMatchOrThrow(matchId);

  const rows = await Prediction.aggregate([
    {
      $match: {
        matchId: match.matchId,
        status: 'scored',
      },
    },
    {
      $group: {
        _id: '$userId',
        userName: { $last: '$userName' },
        totalPoints: { $sum: '$pointsAwarded' },
        totalPredictions: { $sum: 1 },
        exactHits: {
          $sum: {
            $cond: [{ $eq: ['$predictedRuns', '$actualRuns'] }, 1, 0],
          },
        },
        avgError: {
          $avg: { $abs: { $subtract: ['$predictedRuns', '$actualRuns'] } },
        },
        lastScoredAt: { $max: '$scoredAt' },
      },
    },
    {
      $sort: {
        totalPoints: -1,
        exactHits: -1,
        avgError: 1,
        lastScoredAt: 1,
      },
    },
    { $limit: limit },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        userName: 1,
        totalPoints: 1,
        totalPredictions: 1,
        exactHits: 1,
        avgError: { $round: ['$avgError', 2] },
      },
    },
  ]);

  const leaderboard = rows.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));

  return {
    matchId: match.matchId,
    openWindow: getOpenPredictionWindow(match),
    leaderboard,
  };
};

export const getUserPredictions = async (matchId, userId, limit = 20) => {
  const match = await getMatchOrThrow(matchId);
  const predictions = await Prediction.find({
    matchId: match.matchId,
    userId,
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return {
    matchId: match.matchId,
    openWindow: getOpenPredictionWindow(match),
    predictions,
  };
};

export const lockPredictionsForOver = async ({ matchId, cycleCount, innings, overNumber }) => {
  const result = await Prediction.updateMany(
    {
      matchId,
      cycleCount,
      innings,
      targetOver: overNumber,
      status: 'pending',
    },
    {
      $set: {
        status: 'locked',
        lockedAt: new Date(),
      },
    }
  );
  return result.modifiedCount ?? 0;
};

export const scorePredictionsForOver = async ({
  matchId,
  cycleCount,
  innings,
  overNumber,
  actualRuns,
}) => {
  const toScore = await Prediction.find({
    matchId,
    cycleCount,
    innings,
    targetOver: overNumber,
    status: { $in: ['pending', 'locked'] },
  });

  if (toScore.length === 0) return 0;

  const now = new Date();
  const bulkOps = toScore.map((pred) => ({
    updateOne: {
      filter: { _id: pred._id },
      update: {
        $set: {
          status: 'scored',
          actualRuns,
          pointsAwarded: calculatePredictionPoints(pred.predictedRuns, actualRuns),
          scoredAt: now,
        },
      },
    },
  }));

  await Prediction.bulkWrite(bulkOps);
  return toScore.length;
};

let engineAttached = false;

export const attachPredictionLifecycle = () => {
  if (engineAttached) return;
  engineAttached = true;

  matchEvents.on('ball', async ({ match, ball, events }) => {
    try {
      const cycleCount = match.cycleCount ?? 0;

      // 1. Lock any pending predictions as soon as the target over begins
      const lockedCount = await lockPredictionsForOver({
        matchId: match.matchId,
        cycleCount,
        innings: ball.innings,
        overNumber: ball.overNumber,
      });

      // 2. Score predictions as soon as the over (or innings) completes
      let scoredCount = 0;
      if (
        (events?.overCompleted || events?.inningsCompleted) &&
        events?.completedOverNumber !== null &&
        events?.completedOverRuns !== null
      ) {
        scoredCount = await scorePredictionsForOver({
          matchId: match.matchId,
          cycleCount,
          innings: events.completedOverInnings,
          overNumber: events.completedOverNumber,
          actualRuns: events.completedOverRuns,
        });
      }

      if (lockedCount > 0 || scoredCount > 0) {
        const boardData = await getMatchLeaderboard(match.matchId);
        matchEvents.emit('predictions:updated', {
          matchId: match.matchId,
          innings: ball.innings,
          overNumber: ball.overNumber,
          lockedCount,
          scoredCount,
          actualRuns: scoredCount > 0 ? events.completedOverRuns : null,
          leaderboard: boardData.leaderboard,
          openWindow: boardData.openWindow,
        });
      }
    } catch (err) {
      console.error('❌ Prediction lifecycle hook error:', err.message);
    }
  });
};
