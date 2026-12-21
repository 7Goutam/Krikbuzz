import { z } from 'zod';

export const createChatSchema = z.object({
  message: z
    .string({ error: 'Message is required' })
    .transform((val) => val.replace(/[\u0000-\u001F\u007F]/g, '').trim())
    .refine((val) => val.length >= 1, 'Message cannot be empty')
    .refine((val) => val.length <= 300, 'Message cannot exceed 300 characters'),
});

export const chatQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(100, 'limit cannot exceed 100')
    .default(50),
});
