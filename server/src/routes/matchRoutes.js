import { Router } from 'express';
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
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ballsQuerySchema } from '../utils/matchSchemas.js';
import { createPredictionSchema } from '../utils/predictionSchemas.js';
import { simulateBallSchema } from '../utils/simulationSchemas.js';

const router = Router();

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

// Admin-only manual delivery / reset trigger
router.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  validate(simulateBallSchema),
  simulateMatch
);

// Phase 9+: POST /:id/chat
// Phase 10+: POST /:id/ask

export default router;
