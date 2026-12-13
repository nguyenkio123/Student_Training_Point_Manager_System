import { z } from 'zod';

const emptyToNull = (val: string | null | undefined) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export const strongPasswordSchema = z
  .string()
  .min(8, 'validation.passwordMin')
  .max(128)
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, 'validation.passwordComplexity');

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, 'validation.fullNameRequired').max(150),
    faculty: z
      .string()
      .trim()
      .max(150)
      .optional()
      .nullable()
      .transform(emptyToNull),
    className: z
      .string()
      .trim()
      .max(50)
      .optional()
      .nullable()
      .transform(emptyToNull),
  })
  .strip();

export const updatePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'validation.passwordRequired').max(128),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'validation.passwordRequired').max(128),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'validation.passwordMismatch',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'validation.passwordSameAsCurrent',
    path: ['newPassword'],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
