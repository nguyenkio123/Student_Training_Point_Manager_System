import { z } from 'zod';

const emptyToNull = (val: string | null | undefined) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
};

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'validation.roleCodeFormat')
    .max(50)
    .regex(/^[A-Z][A-Z0-9_]*$/, 'validation.roleCodeFormat'),
  name: z.string().trim().min(1, 'validation.roleNameRequired').max(100),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform(emptyToNull),
  baseRole: z.enum(['student', 'manager', 'admin']).default('manager'),
  permissionIds: z.array(z.string().trim().regex(/^\d+$/)).optional().default([]),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(1, 'validation.roleNameRequired').max(100),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform(emptyToNull),
  baseRole: z.enum(['student', 'manager', 'admin']).optional(),
});

export const assignRolePermissionsSchema = z.object({
  permissionIds: z.array(z.string().trim().regex(/^\d+$/)),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type AssignRolePermissionsInput = z.infer<typeof assignRolePermissionsSchema>;
