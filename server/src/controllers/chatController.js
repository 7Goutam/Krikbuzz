import { getChatHistory, postChatMessage } from '../services/chatService.js';

export const getMatchChat = async (req, res) => {
  const { limit } = req.validated.query;
  const result = await getChatHistory(req.params.id, limit);

  res.status(200).json({
    success: true,
    ...result,
  });
};

export const createMatchChat = async (req, res) => {
  const result = await postChatMessage({
    matchId: req.params.id,
    user: req.user,
    message: req.body.message,
  });

  if (result.blocked) {
    return res.status(422).json({
      success: false,
      error: {
        code: 'MESSAGE_BLOCKED',
        message: 'Message blocked by chat moderation',
        details: {
          reason: result.moderation.reason,
          provider: result.moderation.provider,
        },
      },
      moderation: result.moderation,
    });
  }

  return res.status(201).json({
    success: true,
    chat: result.message,
    moderation: result.moderation,
  });
};
