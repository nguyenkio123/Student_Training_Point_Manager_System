import { z } from 'zod';

const semesterFilter = z
  .string()
  .trim()
  .refine((val) => val === '' || /^\d{4}-[1-3]$/.test(val), 'validation.semesterFormat')
  .optional()
  .default('');

export const notificationQuerySchema = z.object({
  filter: z.enum(['all', 'unread']).optional().default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const reportQuerySchema = z.object({
  semester: semesterFilter,
  faculty: z.string().trim().max(150).optional().default(''),
  className: z.string().trim().max(50).optional().default(''),
  eventId: z.string().trim().regex(/^\d*$/, 'validation.eventRequired').optional().default(''),
  lang: z.enum(['vi', 'en']).optional().default('vi'),
});

export const restoreSchema = z.object({
  confirm: z.literal('RESTORE'),
});

export type NotificationQueryInput = z.infer<typeof notificationQuerySchema>;
export type ReportQueryInput = z.infer<typeof reportQuerySchema>;
