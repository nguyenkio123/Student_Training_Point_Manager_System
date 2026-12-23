import { z } from 'zod';

export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, 'validation.titleRequired').max(255),
    description: z.string().trim().max(5000),
    semester: z.string().trim().regex(/^\d{4}-[1-3]$/, 'validation.semesterFormat'),
    location: z.string().trim().max(255),
    categoryId: z.string().trim().regex(/^\d+$/, 'validation.categoryRequired'),
    startTime: z.string().min(1, 'validation.dateTimeInvalid'),
    endTime: z.string().min(1, 'validation.dateTimeInvalid'),
    maxParticipants: z
      .string()
      .trim()
      .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) > 0), 'validation.capacityInvalid'),
  })
  .refine((d) => new Date(d.endTime) > new Date(d.startTime), {
    message: 'validation.timeRange',
    path: ['endTime'],
  });

export type EventFormInput = z.infer<typeof eventFormSchema>;
