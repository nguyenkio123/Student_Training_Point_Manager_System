import { describe, expect, it } from 'vitest';
import { loginSchema } from '@/common/validations/auth.schema';
import {
  updatePasswordSchema,
  updateProfileSchema,
} from '@/common/validations/profile.schema';
import { createRoleSchema } from '@/common/validations/role.schema';
import { userQuerySchema } from '@/common/validations/user.schema';

describe('Backend Zod validation schemas', () => {
  it('validates loginSchema and trims identifier', () => {
    const parsed = loginSchema.parse({
      identifier: '  admin@system.edu.vn  ',
      password: 'secret',
    });
    expect(parsed.identifier).toBe('admin@system.edu.vn');
    expect(() => loginSchema.parse({ identifier: '   ', password: 'secret' })).toThrow();
  });

  it('strips restricted fields from updateProfileSchema (mass-assignment protection)', () => {
    const parsed = updateProfileSchema.parse({
      fullName: 'Nguyen Van A',
      faculty: 'Khoa CNTT',
      className: '24CNTT1',
      roleId: '999',
      isActive: false,
      email: 'attacker@example.com',
      studentCode: 'SV999999',
      password: 'hacked',
    });

    expect(parsed).toEqual({
      fullName: 'Nguyen Van A',
      faculty: 'Khoa CNTT',
      className: '24CNTT1',
    });
    expect('roleId' in parsed).toBe(false);
    expect('isActive' in parsed).toBe(false);
    expect('email' in parsed).toBe(false);
  });

  it('validates updatePasswordSchema rules', () => {
    expect(
      updatePasswordSchema.safeParse({
        currentPassword: 'OldPass1',
        newPassword: 'weak',
        confirmPassword: 'weak',
      }).success
    ).toBe(false);

    expect(
      updatePasswordSchema.safeParse({
        currentPassword: 'OldPass1',
        newPassword: 'NewStrongPass2',
        confirmPassword: 'NewStrongPass2',
      }).success
    ).toBe(true);
  });

  it('validates createRoleSchema code and baseRole', () => {
    expect(
      createRoleSchema.safeParse({
        code: 'EVENT_MOD',
        name: 'Event Moderator',
        baseRole: 'manager',
      }).success
    ).toBe(true);

    expect(
      createRoleSchema.safeParse({
        code: 'event-mod',
        name: 'Invalid Code',
      }).success
    ).toBe(false);
  });

  it('coerces and bounds userQuerySchema pagination parameters', () => {
    expect(userQuerySchema.parse({})).toEqual({
      search: '',
      roleId: '',
      status: 'all',
      page: 1,
      pageSize: 10,
    });
  });
});
