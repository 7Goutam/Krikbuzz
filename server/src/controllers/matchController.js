import {
  getMatchBallsSince,
  getMatchOrThrow,
  listMatches,
} from '../services/matchService.js';
import { simulateNextBall } from '../services/simulationService.js';

export const getMatches = async (_req, res) => {
  const matches = await listMatches();

  res.status(200).json({
    success: true,
    count: matches.length,
    matches,
  });
};

export const getMatchById = async (req, res) => {
  const match = await getMatchOrThrow(req.params.id);

  res.status(200).json({
    success: true,
    match: match.toSummary(),
    battingCard: match.battingCard,
    bowlingCard: match.bowlingCard,
    overSummaries: match.overSummaries,
  });
};

export const getMatchBalls = async (req, res) => {
  const { since, limit } = req.validated.query;
  const result = await getMatchBallsSince(req.params.id, since, limit);

  res.status(200).json({
    success: true,
    ...result,
  });
};

export const simulateMatch = async (req, res) => {
  const result = await simulateNextBall(req.params.id, req.body ?? {}, {
    autoLoop: true,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
};
