import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import type { RegistrationDTO, RegistrationResultValue } from '@/common/types/event.types';
import { PrismaService } from '@/modules/prisma/prisma.service';

const registrationSelect = {
  id: true,
  result: true,
  registered_at: true,
  evaluated_at: true,
  note: true,
  participation_types: { select: { id: true, code: true, name: true } },
  users: {
    select: { id: true, full_name: true, student_code: true, email: true, class_name: true },
  },
  events: {
    select: {
      id: true,
      title: true,
      semester: true,
      location: true,
      start_time: true,
      end_time: true,
      event_categories: { select: { code: true, name: true } },
    },
  },
  training_points: { select: { points: true } },
} satisfies Prisma.event_registrationsSelect;

type RegistrationRow = Prisma.event_registrationsGetPayload<{
  select: typeof registrationSelect;
}>;

function mapRegistration(row: RegistrationRow): RegistrationDTO {
  return {
    id: row.id.toString(),
    result: row.result as RegistrationResultValue,
    registeredAt: row.registered_at.toISOString(),
    evaluatedAt: row.evaluated_at ? row.evaluated_at.toISOString() : null,
    note: row.note,
    points: row.training_points ? row.training_points.points.toNumber() : null,
    participationType: {
      id: row.participation_types.id.toString(),
      code: row.participation_types.code,
      name: row.participation_types.name,
    },
    user: {
      id: row.users.id.toString(),
      fullName: row.users.full_name,
      studentCode: row.users.student_code,
      email: row.users.email,
      className: row.users.class_name,
    },
    event: {
      id: row.events.id.toString(),
      title: row.events.title,
      semester: row.events.semester,
      location: row.events.location,
      startTime: row.events.start_time.toISOString(),
      endTime: row.events.end_time.toISOString(),
      categoryCode: row.events.event_categories.code,
      categoryName: row.events.event_categories.name,
    },
  };
}

@Injectable()
export class RegistrationsRepository {
  constructor(private readonly prisma: PrismaService) {}
  async createRegistration(params: {
    eventId: bigint;
    userId: bigint;
    participationTypeId: bigint;
  }): Promise<RegistrationDTO> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{ id: bigint }[]>`
          SELECT id FROM events WHERE id = ${params.eventId} FOR UPDATE
        `;
        if (locked.length === 0) {
          throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event not found');
        }

        const event = await tx.events.findUniqueOrThrow({
          where: { id: params.eventId },
          select: { start_time: true, max_participants: true },
        });
        if (new Date() >= event.start_time) {
          throw new AppException(
            HttpStatus.CONFLICT,
            'REGISTRATION_CLOSED',
            'Registration is closed because the event has started'
          );
        }

        const type = await tx.participation_types.findUnique({
          where: { id: params.participationTypeId },
          select: { id: true },
        });
        if (!type) {
          throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Participation type not found');
        }

        if (event.max_participants !== null) {
          const taken = await tx.event_registrations.count({
            where: { event_id: params.eventId },
          });
          if (taken >= event.max_participants) {
            throw new AppException(HttpStatus.CONFLICT, 'EVENT_FULL', 'This event is full');
          }
        }

        const row = await tx.event_registrations.create({
          data: {
            event_id: params.eventId,
            user_id: params.userId,
            participation_type_id: params.participationTypeId,
          },
          select: registrationSelect,
        });
        return mapRegistration(row);
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppException(
          HttpStatus.CONFLICT,
          'ALREADY_REGISTERED',
          'You have already registered for this event'
        );
      }
      throw err;
    }
  }

  findRegistrationRef(id: bigint) {
    return this.prisma.event_registrations.findUnique({
      where: { id },
      select: {
        id: true,
        user_id: true,
        result: true,
        events: { select: { manager_id: true, start_time: true } },
      },
    });
  }

  findEventRef(eventId: bigint) {
    return this.prisma.events.findUnique({
      where: { id: eventId },
      select: { id: true, manager_id: true },
    });
  }

  async listByUser(userId: bigint): Promise<RegistrationDTO[]> {
    const rows = await this.prisma.event_registrations.findMany({
      where: { user_id: userId },
      orderBy: { registered_at: 'desc' },
      select: registrationSelect,
    });
    return rows.map(mapRegistration);
  }

  async listByEvent(
    eventId: bigint,
    result?: RegistrationResultValue
  ): Promise<RegistrationDTO[]> {
    const rows = await this.prisma.event_registrations.findMany({
      where: { event_id: eventId, ...(result ? { result } : {}) },
      orderBy: { registered_at: 'asc' },
      select: registrationSelect,
    });
    return rows.map(mapRegistration);
  }

  async deleteRegistration(id: bigint): Promise<void> {
    await this.prisma.event_registrations.delete({ where: { id } });
  }

  async updateResult(
    id: bigint,
    result: RegistrationResultValue,
    note: string | null | undefined
  ): Promise<RegistrationDTO> {
    const row = await this.prisma.event_registrations.update({
      where: { id },
      data: { result, ...(note !== undefined ? { note } : {}) },
      select: registrationSelect,
    });
    return mapRegistration(row);
  }
}
