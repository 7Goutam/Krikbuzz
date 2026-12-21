import { z } from 'zod';

export const ballsQuerySchema = z.object({
  since: z.coerce
    .number()
    .int('since must be an integer')
    .min(0, 'since must be 0 or greater')
    .default(0),
  limit: z.coerce
    .number()
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(500, 'limit cannot exceed 500')
    .default(200),
});
