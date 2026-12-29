import { z } from 'zod';

const emptyToNull = (val: string | null | undefined) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const idString = (message: string) => z.string().trim().regex(/^\d+$/, message);
const semesterSchema = z.string().trim().regex(/^\d{4}-[1-3]$/, 'Định dạng học kỳ phải là YYYY-1..3');
const registrationResultSchema = z.enum(['pending', 'successful', 'unsuccessful']);
const complaintStatusSchema = z.enum(['open', 'in_review', 'resolved', 'rejected']);

const pointsSchema = z
  .number()
  .finite()
  .min(0, 'Điểm phải >= 0')
  .max(999.99, 'Điểm tối đa 999.99')
  .refine((val) => Math.abs(val * 100 - Math.round(val * 100)) < 1e-9, 'Tối đa 2 chữ số thập phân');

export const createPointWeightSchema = z.object({
  categoryId: idString('Vui lòng chọn danh mục'),
  participationTypeId: idString('Vui lòng chọn loại tham gia'),
  points: pointsSchema,
  description: z.string().trim().max(1000).optional().nullable().transform(emptyToNull),
});

export const updatePointWeightSchema = z.object({
  points: pointsSchema.optional(),
  description: z.string().trim().max(1000).optional().nullable().transform(emptyToNull),
});

export const calculateTrainingPointsSchema = z.object({
  semester: semesterSchema,
  eventId: idString('eventId không hợp lệ').optional(),
});

export const createComplaintSchema = z.object({
  registrationId: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform(emptyToNull)
    .refine((val) => val == null || /^\d+$/.test(val), 'Mã đăng ký phải là số'),
  title: z.string().trim().min(1, 'Vui lòng nhập tiêu đề').max(255),
  description: z.string().trim().min(1, 'Vui lòng nhập nội dung khiếu nại').max(5000),
});

export const resolveComplaintSchema = z
  .object({
    status: complaintStatusSchema,
    response: z.string().trim().max(5000).optional().nullable().transform(emptyToNull),
    registrationResult: registrationResultSchema.optional(),
  })
  .refine(
    (data) => (data.status !== 'resolved' && data.status !== 'rejected') || Boolean(data.response),
    { message: 'Vui lòng nhập phản hồi khi giải quyết hoặc từ chối', path: ['response'] }
  );

export type CreatePointWeightInput = z.infer<typeof createPointWeightSchema>;
export type UpdatePointWeightInput = z.infer<typeof updatePointWeightSchema>;
export type CalculateTrainingPointsInput = z.infer<typeof calculateTrainingPointsSchema>;
export type CreateComplaintInput = z.infer<typeof createComplaintSchema>;
export type ResolveComplaintInput = z.infer<typeof resolveComplaintSchema>;
