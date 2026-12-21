import { z } from 'zod';
import { EXTRA_TYPES, WICKET_TYPES } from '../services/scoringEngine.js';

export const simulateBallSchema = z
  .object({
    action: z.enum(['ball', 'reset']).default('ball'),
    runsOffBat: z.number().int().min(0).max(6).optional(),
    extraType: z.enum(EXTRA_TYPES).optional(),
    extraRuns: z.number().int().min(0).max(6).optional(),
    isWicket: z.boolean().optional(),
    wicketType: z.enum(WICKET_TYPES).optional(),
    dismissedBatter: z.string().trim().min(1).max(60).optional(),
    commentary: z.string().trim().max(300).optional(),
  })
  .optional()
  .default({ action: 'ball' });
