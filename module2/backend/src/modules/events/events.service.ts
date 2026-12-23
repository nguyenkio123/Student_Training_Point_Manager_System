import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO, PaginatedResult } from '@/common/types/auth.types';
import type { EventDTO, EventMetaDTO } from '@/common/types/event.types';
import { parseBigIntId } from '@/common/utils/bigint';
import { assertCanManageEvent } from '@/common/utils/event-access';
import type {
  CreateEventInput,
  EventQueryInput,
  UpdateEventInput,
} from '@/common/validations/event.schema';
import { EventsRepository } from './events.repository';

@Injectable()
export class EventsService {
  constructor(private readonly eventsRepository: EventsRepository) {}

  listMeta(): Promise<EventMetaDTO> {
    return this.eventsRepository.listMeta();
  }

  listEvents(actor: AuthUserDTO, query: EventQueryInput): Promise<PaginatedResult<EventDTO>> {
    return this.eventsRepository.listEvents(query, parseBigIntId(actor.id, 'userId'));
  }

  async getEvent(actor: AuthUserDTO, idRaw: string): Promise<EventDTO> {
    const id = parseBigIntId(idRaw, 'id');
    const event = await this.eventsRepository.findEventById(id, parseBigIntId(actor.id, 'userId'));
    if (!event) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event not found');
    }
    return event;
  }

  async createEvent(actor: AuthUserDTO, input: CreateEventInput): Promise<EventDTO> {
    if (actor.baseRole === 'student') {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Students cannot manage events');
    }

    const categoryId = parseBigIntId(input.categoryId, 'categoryId');
    const category = await this.eventsRepository.findCategoryById(categoryId);
    if (!category) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event category not found');
    }

    const actorId = parseBigIntId(actor.id, 'userId');
    return this.eventsRepository.createEvent(
      {
        title: input.title,
        description: input.description ?? null,
        semester: input.semester,
        location: input.location ?? null,
        category_id: categoryId,
        manager_id: actorId,
        start_time: new Date(input.startTime),
        end_time: new Date(input.endTime),
        max_participants: input.maxParticipants ?? null,
      },
      actorId
    );
  }

  async updateEvent(actor: AuthUserDTO, idRaw: string, input: UpdateEventInput): Promise<EventDTO> {
    const id = parseBigIntId(idRaw, 'id');
    const existing = await this.eventsRepository.findEventRef(id);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event not found');
    }
    assertCanManageEvent(actor, existing.manager_id);

    const nextStart = input.startTime ? new Date(input.startTime) : existing.start_time;
    const nextEnd = input.endTime ? new Date(input.endTime) : existing.end_time;
    if (nextEnd <= nextStart) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'INVALID_TIME_RANGE',
        'End time must be after start time'
      );
    }

    const data: Prisma.eventsUncheckedUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.description !== undefined) data.description = input.description;
    if (input.semester !== undefined) data.semester = input.semester;
    if (input.location !== undefined) data.location = input.location;
    if (input.startTime !== undefined) data.start_time = nextStart;
    if (input.endTime !== undefined) data.end_time = nextEnd;

    if (input.categoryId !== undefined) {
      const categoryId = parseBigIntId(input.categoryId, 'categoryId');
      const category = await this.eventsRepository.findCategoryById(categoryId);
      if (!category) {
        throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event category not found');
      }
      data.category_id = categoryId;
    }

    if (input.maxParticipants !== undefined) {
      if (input.maxParticipants !== null) {
        const registered = await this.eventsRepository.countRegistrations(id);
        if (input.maxParticipants < registered) {
          throw new AppException(
            HttpStatus.CONFLICT,
            'CAPACITY_BELOW_REGISTRATIONS',
            'Capacity cannot be lower than the number of current registrations'
          );
        }
      }
      data.max_participants = input.maxParticipants;
    }

    return this.eventsRepository.updateEvent(id, data, parseBigIntId(actor.id, 'userId'));
  }

  async deleteEvent(actor: AuthUserDTO, idRaw: string): Promise<void> {
    const id = parseBigIntId(idRaw, 'id');
    const existing = await this.eventsRepository.findEventRef(id);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event not found');
    }
    assertCanManageEvent(actor, existing.manager_id);
    const registered = await this.eventsRepository.countRegistrations(id);
    if (registered > 0) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'EVENT_HAS_REGISTRATIONS',
        'Cannot delete an event that already has registrations'
      );
    }
    await this.eventsRepository.deleteEvent(id);
  }
}
