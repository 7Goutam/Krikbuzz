import { ChatMessage } from '../models/ChatMessage.js';
import { matchEvents } from '../utils/eventBus.js';
import { getMatchOrThrow } from './matchService.js';
import { moderateChatMessage } from './moderationService.js';

const toClientMessage = (doc) => ({
  id: doc._id.toString(),
  matchId: doc.matchId,
  userId: doc.userId.toString(),
  userName: doc.userName,
  userRole: doc.userRole,
  message: doc.message,
  moderation: {
    status: doc.moderation?.status ?? 'approved',
    reason: doc.moderation?.reason ?? '',
    provider: doc.moderation?.provider ?? 'rule-based',
  },
  createdAt: doc.createdAt,
});

export const getChatHistory = async (matchId, limit = 50) => {
  const match = await getMatchOrThrow(matchId);

  const docs = await ChatMessage.find({
    matchId: match.matchId,
    'moderation.status': { $in: ['approved', 'flagged'] },
  })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  docs.reverse();

  return {
    matchId: match.matchId,
    count: docs.length,
    messages: docs.map(toClientMessage),
  };
};

export const postChatMessage = async ({ matchId, user, message }) => {
  const match = await getMatchOrThrow(matchId);
  const moderation = await moderateChatMessage(message);

  // Persist every message (including blocked ones) for auditability
  const saved = await ChatMessage.create({
    matchId: match.matchId,
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    message,
    moderation,
  });

  const clientMessage = toClientMessage(saved);

  // Only broadcast approved/flagged messages — NEVER leak blocked messages to other fans!
  if (moderation.status !== 'blocked') {
    matchEvents.emit('chat:message', {
      matchId: match.matchId,
      message: clientMessage,
    });
  }

  return {
    blocked: moderation.status === 'blocked',
    moderation,
    message: clientMessage,
  };
};
