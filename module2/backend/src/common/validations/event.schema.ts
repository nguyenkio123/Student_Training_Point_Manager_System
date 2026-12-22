import { z } from 'zod';

const emptyToNull = (val: string | null | undefined) => {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const idString = (message: string) => z.string().trim().regex(/^\d+$/, message);
const isoDateTime = z.string().datetime({ offset: true, message: 'validation.dateTimeInvalid' });
const semesterSchema = z.string().trim().regex(/^\d{4}-[1-3]$/, 'validation.semesterFormat');
const registrationResultSchema = z.enum(['pending', 'successful', 'unsuccessful']);

const eventBaseSchema = z.object({
  title: z.string().trim().min(1, 'validation.titleRequired').max(255),
  description: z.string().trim().max(5000).optional().nullable().transform(emptyToNull),
  semester: semesterSchema,
  location: z.string().trim().max(255).optional().nullable().transform(emptyToNull),
  categoryId: idString('validation.categoryRequired'),
  startTime: isoDateTime,
  endTime: isoDateTime,
  maxParticipants: z.number().int().positive().max(100000).nullable().optional(),
});

export const createEventSchema = eventBaseSchema.refine(
  (data) => new Date(data.endTime) > new Date(data.startTime),
  { message: 'validation.timeRange', path: ['endTime'] }
);

export const updateEventSchema = eventBaseSchema.partial();

export const eventQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  categoryId: z.string().trim().optional().default(''),
  semester: z.string().trim().max(20).optional().default(''),
  timeStatus: z.enum(['all', 'upcoming', 'ongoing', 'ended']).optional().default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const createRegistrationSchema = z.object({
  eventId: idString('validation.eventRequired'),
  participationTypeId: idString('validation.participationTypeRequired'),
});

export const registrationListQuerySchema = z.object({
  eventId: idString('validation.eventRequired'),
  result: registrationResultSchema.optional(),
});

export const updateRegistrationResultSchema = z.object({
  result: registrationResultSchema,
  note: z.string().trim().max(500).optional().nullable().transform(emptyToNull),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventQueryInput = z.infer<typeof eventQuerySchema>;
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>;
export type RegistrationListQueryInput = z.infer<typeof registrationListQuerySchema>;
export type UpdateRegistrationResultInput = z.infer<typeof updateRegistrationResultSchema>;
