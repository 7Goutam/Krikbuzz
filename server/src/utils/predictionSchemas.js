import { z } from 'zod';

export const createPredictionSchema = z.object({
  predictedRuns: z.coerce
    .number({ error: 'predictedRuns must be a number' })
    .int('predictedRuns must be a whole number')
    .min(0, 'predictedRuns cannot be negative')
    .max(60, 'predictedRuns cannot exceed 60'),
  targetOver: z.coerce
    .number()
    .int('targetOver must be a whole number')
    .min(1, 'targetOver must be at least 1')
    .optional(),
  innings: z.coerce
    .number()
    .int()
    .min(1)
    .max(2)
    .optional(),
});
