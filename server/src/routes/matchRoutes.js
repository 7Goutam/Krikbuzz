import { Router } from 'express';
import {
  getMatchBalls,
  getMatchById,
  getMatches,
  simulateMatch,
} from '../controllers/matchController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ballsQuerySchema } from '../utils/matchSchemas.js';
import { simulateBallSchema } from '../utils/simulationSchemas.js';

const router = Router();

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', validate(ballsQuerySchema, 'query'), getMatchBalls);

// Admin-only manual delivery / reset trigger
router.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  validate(simulateBallSchema),
  simulateMatch
);

// Phase 8+: POST /:id/predictions, GET /:id/leaderboard
// Phase 9+: POST /:id/chat
// Phase 10+: POST /:id/ask

export default router;
