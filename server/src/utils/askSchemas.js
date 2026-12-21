import { z } from 'zod';

export const askMatchSchema = z.object({
  question: z
    .string({ error: 'Question is required' })
    .transform((val) => val.replace(/[\u0000-\u001F\u007F]/g, '').trim())
    .refine((val) => val.length >= 3, 'Question must be at least 3 characters')
    .refine((val) => val.length <= 300, 'Question cannot exceed 300 characters'),
});
