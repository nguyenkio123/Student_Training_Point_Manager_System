import { z } from 'zod';

const emptyToNull = (val: string | null | undefined) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const idString = (message: string) => z.string().trim().regex(/^\d+$/, message);
const semesterSchema = z.string().trim().regex(/^\d{4}-[1-3]$/, 'validation.semesterFormat');
const optionalSemesterFilterSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || /^\d{4}-[1-3]$/.test(val), 'validation.semesterFormat')
  .optional()
  .default('');

const registrationResultSchema = z.enum(['pending', 'successful', 'unsuccessful']);
const complaintStatusSchema = z.enum(['open', 'in_review', 'resolved', 'rejected']);

const pointsSchema = z
  .number()
  .finite()
  .min(0, 'validation.pointsMin')
  .max(999.99, 'validation.pointsMax')
  .refine((val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-9, 'validation.pointsDecimals');

// 1. Point Weights (Quy tắc & trọng số điểm)
export const createPointWeightSchema = z.object({
  categoryId: idString('validation.categoryRequired'),
  participationTypeId: idString('validation.participationTypeRequired'),
  points: pointsSchema,
  description: z.string().trim().max(1000).optional().nullable().transform(emptyToNull),
});

export const updatePointWeightSchema = z.object({
  points: pointsSchema.optional(),
  description: z.string().trim().max(1000).optional().nullable().transform(emptyToNull),
});

export const pointWeightQuerySchema = z.object({
  categoryId: z.string().trim().regex(/^\d*$/, 'validation.categoryInvalid').optional().default(''),
  participationTypeId: z
    .string()
    .trim()
    .regex(/^\d*$/, 'validation.participationTypeInvalid')
    .optional()
    .default(''),
});

// 2. Training Points (Tính & xem điểm rèn luyện)
export const calculateTrainingPointsSchema = z.object({
  semester: semesterSchema,
  eventId: idString('validation.eventRequired').optional(),
});

export const trainingPointSummaryQuerySchema = z.object({
  semester: optionalSemesterFilterSchema,
  search: z.string().trim().max(100).optional().default(''),
  faculty: z.string().trim().max(150).optional().default(''),
  className: z.string().trim().max(50).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const myTrainingPointsQuerySchema = z.object({
  semester: optionalSemesterFilterSchema,
});

// 3. Complaints (Khiếu nại điểm rèn luyện)
export const createComplaintSchema = z.object({
  registrationId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform(emptyToNull)
    .refine((val) => val == null || /^\d+$/.test(val), 'validation.registrationInvalid'),
  title: z.string().trim().min(1, 'validation.titleRequired').max(255),
  description: z.string().trim().min(1, 'validation.descriptionRequired').max(5000),
});

export const complaintQuerySchema = z.object({
  status: z.enum(['all', 'open', 'in_review', 'resolved', 'rejected']).optional().default('all'),
  search: z.string().trim().max(100).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const resolveComplaintSchema = z
  .object({
    status: complaintStatusSchema,
    response: z.string().trim().max(5000).optional().nullable().transform(emptyToNull),
    registrationResult: registrationResultSchema.optional(),
  })
  .refine(
    (data) =>
      (data.status !== 'resolved' && data.status !== 'rejected') || Boolean(data.response),
    {
      message: 'validation.responseRequired',
      path: ['response'],
    }
  );

export type CreatePointWeightInput = z.infer<typeof createPointWeightSchema>;
export type UpdatePointWeightInput = z.infer<typeof updatePointWeightSchema>;
export type PointWeightQueryInput = z.infer<typeof pointWeightQuerySchema>;
export type CalculateTrainingPointsInput = z.infer<typeof calculateTrainingPointsSchema>;
export type TrainingPointSummaryQueryInput = z.infer<typeof trainingPointSummaryQuerySchema>;
export type MyTrainingPointsQueryInput = z.infer<typeof myTrainingPointsQuerySchema>;
export type CreateComplaintInput = z.infer<typeof createComplaintSchema>;
export type ComplaintQueryInput = z.infer<typeof complaintQuerySchema>;
export type ResolveComplaintInput = z.infer<typeof resolveComplaintSchema>;