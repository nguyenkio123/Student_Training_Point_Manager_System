import { describe, expect, it } from 'vitest';
import {
  ADMIN_CORE_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSIONS,
  hasRequiredPermissions,
} from '@/lib/rbac/permissions';

describe('RBAC permission helpers', () => {
  it('checks single and multiple permissions in all mode', () => {
    const granted = [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_CREATE];

    expect(hasRequiredPermissions(granted, PERMISSIONS.USERS_READ)).toBe(true);
    expect(
      hasRequiredPermissions(granted, [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_CREATE], 'all')
    ).toBe(true);
    expect(
      hasRequiredPermissions(granted, [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_DELETE], 'all')
    ).toBe(false);
  });

  it('checks multiple permissions in any mode', () => {
    const granted = [PERMISSIONS.USERS_READ];

    expect(
      hasRequiredPermissions(granted, [PERMISSIONS.USERS_READ, PERMISSIONS.USERS_DELETE], 'any')
    ).toBe(true);
    expect(
      hasRequiredPermissions(granted, [PERMISSIONS.ROLES_READ, PERMISSIONS.USERS_DELETE], 'any')
    ).toBe(false);
  });

  it('handles empty requirements and empty user permissions safely', () => {
    expect(hasRequiredPermissions([], [])).toBe(true);
    expect(hasRequiredPermissions([], PERMISSIONS.USERS_READ)).toBe(false);
  });

  it('keeps ADMIN core permissions included in ADMIN default role', () => {
    const adminSet = new Set(DEFAULT_ROLE_PERMISSIONS.ADMIN);
    for (const corePerm of ADMIN_CORE_PERMISSIONS) {
      expect(adminSet.has(corePerm)).toBe(true);
    }
  });
});
