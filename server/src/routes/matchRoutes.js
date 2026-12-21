import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { postAskMatch } from '../controllers/askController.js';
import { createMatchChat, getMatchChat } from '../controllers/chatController.js';
import {
  getMatchBalls,
  getMatchById,
  getMatches,
  simulateMatch,
} from '../controllers/matchController.js';
import {
  createPrediction,
  getLeaderboard,
  getMyPredictions,
} from '../controllers/predictionController.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/chatRateLimiter.js';
import { validate } from '../middleware/validate.js';
import { askMatchSchema } from '../utils/askSchemas.js';
import { chatQuerySchema, createChatSchema } from '../utils/chatSchemas.js';
import { ballsQuerySchema } from '../utils/matchSchemas.js';
import { createPredictionSchema } from '../utils/predictionSchemas.js';
import { simulateBallSchema } from '../utils/simulationSchemas.js';

const router = Router();

const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many Ask the Match questions. Please wait a moment.',
    },
  },
});

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', validate(ballsQuerySchema, 'query'), getMatchBalls);

// Predictions & live leaderboard
router.post(
  '/:id/predictions',
  requireAuth,
  validate(createPredictionSchema),
  createPrediction
);
router.get('/:id/predictions/me', requireAuth, getMyPredictions);
router.get('/:id/leaderboard', getLeaderboard);

// Moderated fan chat (max 5 messages / 10 seconds per user)
router.get('/:id/chat', validate(chatQuerySchema, 'query'), getMatchChat);
router.post(
  '/:id/chat',
  requireAuth,
  chatRateLimiter,
  validate(createChatSchema),
  createMatchChat
);

// Grounded AI Q&A ("Ask the Match")
router.post(
  '/:id/ask',
  optionalAuth,
  askLimiter,
  validate(askMatchSchema),
  postAskMatch
);

// Admin-only manual delivery / reset trigger
router.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  validate(simulateBallSchema),
  simulateMatch
);

export default router;
