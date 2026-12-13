import { z } from 'zod';
import { strongPasswordSchema } from './profile.schema';

const emptyToNull = (val: string | null | undefined) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('validation.emailInvalid').max(255),
  fullName: z.string().trim().min(1, 'validation.fullNameRequired').max(150),
  studentCode: z
    .string()
    .trim()
    .max(30)
    .optional()
    .nullable()
    .transform(emptyToNull),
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
  password: strongPasswordSchema,
  roleId: z.string().trim().regex(/^\d+$/, 'validation.roleRequired'),
  isActive: z.boolean().default(true),
});

export const updateUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('validation.emailInvalid').max(255).optional(),
  fullName: z.string().trim().min(1, 'validation.fullNameRequired').max(150).optional(),
  studentCode: z
    .string()
    .trim()
    .max(30)
    .optional()
    .nullable()
    .transform(emptyToNull),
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
  roleId: z.string().trim().regex(/^\d+$/, 'validation.roleRequired').optional(),
});

export const toggleUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const adminResetPasswordSchema = z
  .object({
    password: strongPasswordSchema.optional(),
    autoGenerate: z.boolean().optional().default(false),
  })
  .refine((data) => data.autoGenerate || Boolean(data.password), {
    message: 'validation.passwordRequired',
    path: ['password'],
  });

export const userQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  roleId: z.string().trim().optional().default(''),
  status: z.enum(['all', 'active', 'locked']).optional().default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ToggleUserStatusInput = z.infer<typeof toggleUserStatusSchema>;
export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;
export type UserQueryInput = z.infer<typeof userQuerySchema>;
