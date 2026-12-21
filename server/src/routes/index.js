import { Router } from 'express';
import healthRoutes from './healthRoutes.js';

const router = Router();

router.use('/health', healthRoutes);

// Phase 3+: mount /auth and /matches routers here

export default router;
