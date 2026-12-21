import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { ApiError } from '../utils/ApiError.js';
import { buildInitialDemoMatch, DEMO_MATCH_ID } from '../utils/demoMatchData.js';

export const ensureDemoMatch = async () => {
  const existing = await Match.findOne({ matchId: DEMO_MATCH_ID });
  if (existing) {
    return existing;
  }

  return Match.create(buildInitialDemoMatch(0));
};

export const listMatches = async () => {
  const matches = await Match.find({}).sort({ updatedAt: -1 });
  // Keep demo match pinned first when multiple matches exist
  matches.sort((a, b) => {
    if (a.matchId === DEMO_MATCH_ID) return -1;
    if (b.matchId === DEMO_MATCH_ID) return 1;
    return 0;
  });

  return matches.map((m) => m.toSummary());
};

export const getMatchOrThrow = async (matchId) => {
  const normalizedId = String(matchId).trim().toLowerCase();
  const match = await Match.findOne({ matchId: normalizedId });
  if (!match) {
    throw ApiError.notFound(`Match "${normalizedId}" not found`);
  }
  return match;
};

export const getMatchBallsSince = async (matchId, since = 0, limit = 200) => {
  const match = await getMatchOrThrow(matchId);

  const balls = await Ball.find({
    matchId: match.matchId,
    seq: { $gt: since },
  })
    .sort({ seq: 1 })
    .limit(limit)
    .lean();

  return {
    matchId: match.matchId,
    since,
    latestSeq: match.lastSeq,
    count: balls.length,
    balls,
  };
};
