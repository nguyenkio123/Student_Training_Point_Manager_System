import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import type { RegistrationDTO } from '@/common/types/event.types';
import { parseBigIntId } from '@/common/utils/bigint';
import { assertCanManageEvent } from '@/common/utils/event-access';
import type {
  CreateRegistrationInput,
  RegistrationListQueryInput,
  UpdateRegistrationResultInput,
} from '@/common/validations/event.schema';
import { RegistrationsRepository } from './registrations.repository';

@Injectable()
export class RegistrationsService {
  constructor(private readonly registrationsRepository: RegistrationsRepository) {}

  register(actor: AuthUserDTO, input: CreateRegistrationInput): Promise<RegistrationDTO> {
    return this.registrationsRepository.createRegistration({
      eventId: parseBigIntId(input.eventId, 'eventId'),
      userId: parseBigIntId(actor.id, 'userId'),
      participationTypeId: parseBigIntId(input.participationTypeId, 'participationTypeId'),
    });
  }

  async cancel(actor: AuthUserDTO, idRaw: string): Promise<void> {
    const id = parseBigIntId(idRaw, 'id');
    const registration = await this.registrationsRepository.findRegistrationRef(id);
    if (!registration || registration.user_id !== parseBigIntId(actor.id, 'userId')) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Registration not found');
    }

    if (registration.result !== 'pending' || new Date() >= registration.events.start_time) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'CANNOT_CANCEL',
        'Registration can no longer be cancelled'
      );
    }
    await this.registrationsRepository.deleteRegistration(id);
  }

  listMine(actor: AuthUserDTO): Promise<RegistrationDTO[]> {
    return this.registrationsRepository.listByUser(parseBigIntId(actor.id, 'userId'));
  }

  async listForEvent(
    actor: AuthUserDTO,
    query: RegistrationListQueryInput
  ): Promise<RegistrationDTO[]> {
    const eventId = parseBigIntId(query.eventId, 'eventId');
    const event = await this.registrationsRepository.findEventRef(eventId);
    if (!event) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event not found');
    }
    assertCanManageEvent(actor, event.manager_id);
    return this.registrationsRepository.listByEvent(eventId, query.result);
  }

  async updateResult(
    actor: AuthUserDTO,
    idRaw: string,
    input: UpdateRegistrationResultInput
  ): Promise<RegistrationDTO> {
    const id = parseBigIntId(idRaw, 'id');
    const registration = await this.registrationsRepository.findRegistrationRef(id);
    if (!registration) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Registration not found');
    }
    assertCanManageEvent(actor, registration.events.manager_id);

    if (new Date() < registration.events.start_time) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'EVENT_NOT_STARTED',
        'Attendance can only be confirmed after the event starts'
      );
    }

    try {
      return await this.registrationsRepository.updateResult(id, input.result, input.note);
    } catch (err) {
      if (err instanceof Error && err.message.includes('No point_weight configured')) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'POINT_WEIGHT_MISSING',
          'No point weight is configured for this event category and participation type'
        );
      }
      throw err;
    }
  }
}
