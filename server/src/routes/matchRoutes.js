import { Router } from 'express';
import {
  getMatchBalls,
  getMatchById,
  getMatches,
} from '../controllers/matchController.js';
import { validate } from '../middleware/validate.js';
import { ballsQuerySchema } from '../utils/matchSchemas.js';

const router = Router();

router.get('/', getMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', validate(ballsQuerySchema, 'query'), getMatchBalls);

// Phase 5+: POST /:id/simulate (admin only)
// Phase 8+: POST /:id/predictions, GET /:id/leaderboard
// Phase 9+: POST /:id/chat
// Phase 10+: POST /:id/ask

export default router;
