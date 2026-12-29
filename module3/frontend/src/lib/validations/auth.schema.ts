import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'validation.identifierRequired')
    .max(120),
  password: z.string().min(1, 'validation.passwordRequired').max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;
