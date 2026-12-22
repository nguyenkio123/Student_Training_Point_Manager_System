import { describe, expect, it, vi } from 'vitest';
import { PERMISSIONS } from '@/common/constants/permissions';
import { AppException } from '@/common/errors/app.exception';
import {
  authenticateRequestToken,
  type JwtAuthDeps,
} from '@/common/guards/jwt-auth.guard';
import { assertPermissionsRequirement } from '@/common/guards/permissions.guard';
import type { AuthUserDTO } from '@/common/types/auth.types';

function makeAuthUser(overrides: Partial<AuthUserDTO> = {}): AuthUserDTO {
  return {
    id: '10',
    email: 'user@system.edu.vn',
    studentCode: 'SV001',
    fullName: 'Test User',
    faculty: 'CNTT',
    className: '24CNTT1',
    isActive: true,
    status: 'active',
    baseRole: 'student',
    role: {
      id: '3',
      code: 'STUDENT',
      name: 'Student',
      baseRole: 'student',
      isSystem: true,
    },
    permissions: [PERMISSIONS.EVENTS_READ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeDeps(overrides: Partial<JwtAuthDeps> = {}): JwtAuthDeps {
  return {
    verifyToken: vi.fn().mockResolvedValue({ sub: '10', email: 'user@system.edu.vn' }),
    findUserById: vi.fn().mockResolvedValue(makeAuthUser()),
    clearCookie: vi.fn(),
    ...overrides,
  };
}

describe('NestJS Dynamic RBAC Auth Guards', () => {
  it('rejects missing or invalid JWT token with 401 UNAUTHORIZED', async () => {
    await expect(authenticateRequestToken(null, makeDeps())).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    } satisfies Partial<AppException>);

    await expect(
      authenticateRequestToken(
        'bad-token',
        makeDeps({ verifyToken: vi.fn().mockResolvedValue(null) })
      )
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('immediately rejects locked user with 403 ACCOUNT_LOCKED and clears cookie', async () => {
    const clearCookie = vi.fn();
    const deps = makeDeps({
      findUserById: vi
        .fn()
        .mockResolvedValue(makeAuthUser({ isActive: false, status: 'locked' })),
      clearCookie,
    });

    await expect(authenticateRequestToken('valid', deps)).rejects.toMatchObject({
      code: 'ACCOUNT_LOCKED',
    });
    expect(clearCookie).toHaveBeenCalledTimes(1);
  });

  it('enforces PermissionsGuard in all and any modes and respects revocation immediately', () => {
    const user = makeAuthUser({ permissions: [PERMISSIONS.USERS_READ] });

    expect(
      assertPermissionsRequirement(user, {
        codes: [PERMISSIONS.USERS_READ],
        mode: 'all',
      })
    ).toBe(true);

    expect(
      assertPermissionsRequirement(user, {
        codes: [PERMISSIONS.ROLES_READ, PERMISSIONS.USERS_READ],
        mode: 'any',
      })
    ).toBe(true);

    const revokedUser = makeAuthUser({ permissions: [] });
    expect(() =>
      assertPermissionsRequirement(revokedUser, {
        codes: [PERMISSIONS.USERS_READ],
        mode: 'all',
      })
    ).toThrowError(AppException);
  });
});
