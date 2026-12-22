import { describe, expect, it, vi } from 'vitest';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { assertCanManageEvent } from '@/common/utils/event-access';
import {
  createEventSchema,
  createRegistrationSchema,
  updateRegistrationResultSchema,
} from '@/common/validations/event.schema';
import { computeTimeStatus } from '@/modules/events/events.repository';
import type { RegistrationsRepository } from '@/modules/registrations/registrations.repository';
import { RegistrationsService } from '@/modules/registrations/registrations.service';

function makeUser(id: string, baseRole: 'student' | 'manager' | 'admin'): AuthUserDTO {
  return {
    id,
    email: `${baseRole}${id}@example.com`,
    studentCode: null,
    fullName: `${baseRole} ${id}`,
    faculty: null,
    className: null,
    isActive: true,
    status: 'active',
    baseRole,
    role: { id: '1', code: baseRole.toUpperCase(), name: baseRole, baseRole, isSystem: true },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    permissions: [],
  };
}

const HOUR = 60 * 60 * 1000;

describe('event schemas', () => {
  const valid = {
    title: 'Hội thảo',
    semester: '2026-1',
    categoryId: '1',
    startTime: '2026-12-20T01:00:00.000Z',
    endTime: '2026-12-20T03:00:00.000Z',
  };

  it('accepts a valid payload', () => {
    expect(createEventSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects end time not after start time', () => {
    const result = createEventSchema.safeParse({ ...valid, endTime: valid.startTime });
    expect(result.success).toBe(false);
  });

  it('rejects semester with a wrong format', () => {
    expect(createEventSchema.safeParse({ ...valid, semester: '2026-4' }).success).toBe(false);
    expect(createEventSchema.safeParse({ ...valid, semester: '26-1' }).success).toBe(false);
  });

  it('validates registration payloads', () => {
    expect(createRegistrationSchema.safeParse({ eventId: '5', participationTypeId: '2' }).success).toBe(true);
    expect(createRegistrationSchema.safeParse({ eventId: 'abc', participationTypeId: '2' }).success).toBe(false);
    expect(updateRegistrationResultSchema.safeParse({ result: 'successful' }).success).toBe(true);
    expect(updateRegistrationResultSchema.safeParse({ result: 'done' }).success).toBe(false);
  });
});

describe('assertCanManageEvent', () => {
  it('lets admin manage any event', () => {
    expect(() => assertCanManageEvent(makeUser('1', 'admin'), BigInt(99))).not.toThrow();
  });

  it('lets a manager manage only their own events', () => {
    expect(() => assertCanManageEvent(makeUser('2', 'manager'), BigInt(2))).not.toThrow();
    expect(() => assertCanManageEvent(makeUser('2', 'manager'), BigInt(3))).toThrow(AppException);
  });

  it('blocks students', () => {
    expect(() => assertCanManageEvent(makeUser('4', 'student'), BigInt(4))).toThrow(AppException);
  });
});

describe('computeTimeStatus', () => {
  const now = new Date('2026-12-18T10:00:00.000Z');
  const at = (h: number) => new Date(now.getTime() + h * HOUR);

  it('classifies upcoming / ongoing / ended', () => {
    expect(computeTimeStatus(at(1), at(3), now)).toBe('upcoming');
    expect(computeTimeStatus(at(-1), at(1), now)).toBe('ongoing');
    expect(computeTimeStatus(at(-3), at(-1), now)).toBe('ended');
  });
});

describe('RegistrationsService rules', () => {
  function build(ref: {
    user_id: bigint;
    result: 'pending' | 'successful' | 'unsuccessful';
    startOffsetH: number;
    managerId?: bigint;
  }) {
    const repo = {
      findRegistrationRef: vi.fn().mockResolvedValue({
        id: BigInt(10),
        user_id: ref.user_id,
        result: ref.result,
        events: {
          manager_id: ref.managerId ?? BigInt(2),
          start_time: new Date(Date.now() + ref.startOffsetH * HOUR),
        },
      }),
      deleteRegistration: vi.fn().mockResolvedValue(undefined),
      updateResult: vi.fn(),
    };
    return { repo, service: new RegistrationsService(repo as unknown as RegistrationsRepository) };
  }

  it('cancels own pending registration before the event starts', async () => {
    const { repo, service } = build({ user_id: BigInt(4), result: 'pending', startOffsetH: 5 });
    await service.cancel(makeUser('4', 'student'), '10');
    expect(repo.deleteRegistration).toHaveBeenCalledWith(BigInt(10));
  });

  it('refuses to cancel after the event started', async () => {
    const { repo, service } = build({ user_id: BigInt(4), result: 'pending', startOffsetH: -1 });
    await expect(service.cancel(makeUser('4', 'student'), '10')).rejects.toMatchObject({
      code: 'CANNOT_CANCEL',
    });
    expect(repo.deleteRegistration).not.toHaveBeenCalled();
  });

  it("does not expose another student's registration", async () => {
    const { service } = build({ user_id: BigInt(7), result: 'pending', startOffsetH: 5 });
    await expect(service.cancel(makeUser('4', 'student'), '10')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('blocks result confirmation before the event starts', async () => {
    const { repo, service } = build({ user_id: BigInt(4), result: 'pending', startOffsetH: 5 });
    await expect(
      service.updateResult(makeUser('2', 'manager'), '10', { result: 'successful' })
    ).rejects.toMatchObject({ code: 'EVENT_NOT_STARTED' });
    expect(repo.updateResult).not.toHaveBeenCalled();
  });

  it('blocks a manager who does not own the event', async () => {
    const { service } = build({
      user_id: BigInt(4),
      result: 'pending',
      startOffsetH: -2,
      managerId: BigInt(2),
    });
    await expect(
      service.updateResult(makeUser('3', 'manager'), '10', { result: 'successful' })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('maps the missing point weight trigger error to a clear code', async () => {
    const { repo, service } = build({ user_id: BigInt(4), result: 'pending', startOffsetH: -2 });
    repo.updateResult.mockRejectedValue(
      new Error('No point_weight configured for category_id=1 and participation_type_id=2')
    );
    await expect(
      service.updateResult(makeUser('2', 'manager'), '10', { result: 'successful' })
    ).rejects.toMatchObject({ code: 'POINT_WEIGHT_MISSING' });
  });
});
