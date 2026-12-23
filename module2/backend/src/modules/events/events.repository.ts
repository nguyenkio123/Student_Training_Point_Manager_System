import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PaginatedResult } from '@/common/types/auth.types';
import type {
  EventDTO,
  EventMetaDTO,
  EventTimeStatus,
} from '@/common/types/event.types';
import { parseBigIntId } from '@/common/utils/bigint';
import type { EventQueryInput } from '@/common/validations/event.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';

function buildEventSelect(actorId: bigint) {
  return {
    id: true,
    title: true,
    description: true,
    semester: true,
    location: true,
    start_time: true,
    end_time: true,
    max_participants: true,
    created_at: true,
    updated_at: true,
    event_categories: { select: { id: true, code: true, name: true } },
    users: { select: { id: true, full_name: true } },
    _count: { select: { event_registrations: true } },
    event_registrations: {
      where: { user_id: actorId },
      select: {
        id: true,
        result: true,
        participation_type_id: true,
        registered_at: true,
      },
    },
  } satisfies Prisma.eventsSelect;
}

type EventRow = Prisma.eventsGetPayload<{
  select: ReturnType<typeof buildEventSelect>;
}>;

export function computeTimeStatus(start: Date, end: Date, now: Date): EventTimeStatus {
  if (now < start) return 'upcoming';
  if (now <= end) return 'ongoing';
  return 'ended';
}

function mapEvent(row: EventRow, now: Date): EventDTO {
  const mine = row.event_registrations[0];
  return {
    id: row.id.toString(),
    title: row.title,
    description: row.description,
    semester: row.semester,
    location: row.location,
    startTime: row.start_time.toISOString(),
    endTime: row.end_time.toISOString(),
    maxParticipants: row.max_participants,
    registeredCount: row._count.event_registrations,
    timeStatus: computeTimeStatus(row.start_time, row.end_time, now),
    category: {
      id: row.event_categories.id.toString(),
      code: row.event_categories.code,
      name: row.event_categories.name,
    },
    manager: { id: row.users.id.toString(), fullName: row.users.full_name },
    myRegistration: mine
      ? {
          id: mine.id.toString(),
          result: mine.result,
          participationTypeId: mine.participation_type_id.toString(),
          registeredAt: mine.registered_at.toISOString(),
        }
      : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

@Injectable()
export class EventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listMeta(): Promise<EventMetaDTO> {
    const [categories, types] = await Promise.all([
      this.prisma.event_categories.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, code: true, name: true },
      }),
      this.prisma.participation_types.findMany({
        orderBy: { id: 'asc' },
        select: { id: true, code: true, name: true, description: true },
      }),
    ]);

    return {
      categories: categories.map((c) => ({ id: c.id.toString(), code: c.code, name: c.name })),
      participationTypes: types.map((t) => ({
        id: t.id.toString(),
        code: t.code,
        name: t.name,
        description: t.description,
      })),
    };
  }

  async listEvents(query: EventQueryInput, actorId: bigint): Promise<PaginatedResult<EventDTO>> {
    const now = new Date();
    const where: Prisma.eventsWhereInput = {};

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.categoryId) where.category_id = parseBigIntId(query.categoryId, 'categoryId');
    if (query.semester) where.semester = query.semester;

    if (query.timeStatus === 'upcoming') {
      where.start_time = { gt: now };
    } else if (query.timeStatus === 'ongoing') {
      where.start_time = { lte: now };
      where.end_time = { gte: now };
    } else if (query.timeStatus === 'ended') {
      where.end_time = { lt: now };
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.events.findMany({
        where,
        orderBy: [{ start_time: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: buildEventSelect(actorId),
      }),
      this.prisma.events.count({ where }),
    ]);

    return {
      items: rows.map((row) => mapEvent(row, now)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async findEventById(id: bigint, actorId: bigint): Promise<EventDTO | null> {
    const row = await this.prisma.events.findUnique({
      where: { id },
      select: buildEventSelect(actorId),
    });
    return row ? mapEvent(row, new Date()) : null;
  }

  findEventRef(id: bigint) {
    return this.prisma.events.findUnique({
      where: { id },
      select: { id: true, manager_id: true, start_time: true, end_time: true },
    });
  }

  countRegistrations(eventId: bigint): Promise<number> {
    return this.prisma.event_registrations.count({ where: { event_id: eventId } });
  }

  findCategoryById(id: bigint) {
    return this.prisma.event_categories.findUnique({ where: { id }, select: { id: true } });
  }

  async createEvent(data: Prisma.eventsUncheckedCreateInput, actorId: bigint): Promise<EventDTO> {
    const row = await this.prisma.events.create({
      data,
      select: buildEventSelect(actorId),
    });
    return mapEvent(row, new Date());
  }

  async updateEvent(
    id: bigint,
    data: Prisma.eventsUncheckedUpdateInput,
    actorId: bigint
  ): Promise<EventDTO> {
    const row = await this.prisma.events.update({
      where: { id },
      data,
      select: buildEventSelect(actorId),
    });
    return mapEvent(row, new Date());
  }

  async deleteEvent(id: bigint): Promise<void> {
    await this.prisma.events.delete({ where: { id } });
  }
}
