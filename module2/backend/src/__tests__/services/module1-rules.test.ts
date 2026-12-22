import { describe, expect, it, vi } from 'vitest';
import { ADMIN_CORE_PERMISSIONS, PERMISSIONS } from '@/common/constants/permissions';
import type { PermissionDTO, RoleDTO, UserDTO } from '@/common/types/auth.types';
import { PermissionsRepository } from '@/modules/permissions/permissions.repository';
import { RolesRepository } from '@/modules/roles/roles.repository';
import { RolesService, type RolesServicePorts } from '@/modules/roles/roles.service';
import { UsersRepository } from '@/modules/users/users.repository';
import { UsersService, type UsersServicePorts } from '@/modules/users/users.service';

function makeRole(overrides: Partial<RoleDTO> = {}): RoleDTO {
  return {
    id: '1',
    code: 'ADMIN',
    name: 'Administrator',
    description: null,
    baseRole: 'admin',
    isSystem: true,
    userCount: 1,
    permissionCount: 23,
    permissionIds: ['1'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeUser(overrides: Partial<UserDTO> = {}): UserDTO {
  return {
    id: '1',
    email: 'admin@system.edu.vn',
    studentCode: null,
    fullName: 'Admin',
    faculty: null,
    className: null,
    isActive: true,
    status: 'active',
    baseRole: 'admin',
    role: {
      id: '1',
      code: 'ADMIN',
      name: 'Administrator',
      baseRole: 'admin',
      isSystem: true,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const usersService = new UsersService(
  {} as UsersRepository,
  {} as RolesRepository
);
const rolesService = new RolesService(
  {} as RolesRepository,
  {} as PermissionsRepository
);

function makeUsersPorts(overrides: Partial<UsersServicePorts> = {}): UsersServicePorts {
  return {
    findRoleById: vi.fn().mockResolvedValue(makeRole()),
    findUserById: vi.fn().mockResolvedValue(makeUser()),
    countActiveAdmins: vi.fn().mockResolvedValue(1),
    createUser: vi.fn().mockResolvedValue(makeUser({ id: '2' })),
    updateUserAdmin: vi.fn().mockResolvedValue(makeUser()),
    updateUserStatus: vi
      .fn()
      .mockResolvedValue(makeUser({ isActive: false, status: 'locked' })),
    updateUserPassword: vi.fn().mockResolvedValue(undefined),
    deleteUser: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function makeRolesPorts(overrides: Partial<RolesServicePorts> = {}): RolesServicePorts {
  return {
    findRoleById: vi.fn().mockResolvedValue(makeRole()),
    findPermissionsByIds: vi.fn().mockResolvedValue([]),
    createRole: vi.fn().mockResolvedValue(makeRole({ id: '4', isSystem: false })),
    updateRole: vi.fn().mockResolvedValue(makeRole()),
    deleteRole: vi.fn().mockResolvedValue(undefined),
    replaceRolePermissions: vi.fn().mockResolvedValue(makeRole()),
    ...overrides,
  };
}

describe('NestJS UsersService & RolesService safety invariants', () => {
  it('requires studentCode for student accounts', async () => {
    const ports = makeUsersPorts({
      findRoleById: vi.fn().mockResolvedValue(
        makeRole({ id: '3', code: 'STUDENT', baseRole: 'student' })
      ),
    });

    await expect(
      usersService.createUserAccount(
        {
          email: 'sv@system.edu.vn',
          fullName: 'Sinh Vien',
          studentCode: null,
          faculty: null,
          className: null,
          password: 'Password1',
          roleId: '3',
          isActive: true,
        },
        ports
      )
    ).rejects.toMatchObject({ code: 'STUDENT_CODE_REQUIRED' });
  });

  it('prevents self-lock, self-delete, and locking/deleting/demoting last admin', async () => {
    const selfPorts = makeUsersPorts({ countActiveAdmins: vi.fn().mockResolvedValue(2) });

    await expect(
      usersService.toggleUserAccountStatus('1', '1', false, selfPorts)
    ).rejects.toMatchObject({ code: 'CANNOT_LOCK_SELF' });

    await expect(
      usersService.deleteUserAccount('1', '1', selfPorts)
    ).rejects.toMatchObject({ code: 'CANNOT_DELETE_SELF' });

    const lastAdminPorts = makeUsersPorts({
      findUserById: vi.fn().mockResolvedValue(makeUser({ id: '2', baseRole: 'admin' })),
      findRoleById: vi
        .fn()
        .mockResolvedValue(makeRole({ id: '2', code: 'MANAGER', baseRole: 'manager' })),
      countActiveAdmins: vi.fn().mockResolvedValue(1),
    });

    await expect(
      usersService.toggleUserAccountStatus('99', '2', false, lastAdminPorts)
    ).rejects.toMatchObject({ code: 'LAST_ADMIN_REQUIRED' });

    await expect(
      usersService.deleteUserAccount('99', '2', lastAdminPorts)
    ).rejects.toMatchObject({ code: 'LAST_ADMIN_REQUIRED' });

    await expect(
      usersService.updateUserAccount('2', { roleId: '2' }, lastAdminPorts)
    ).rejects.toMatchObject({ code: 'LAST_ADMIN_REQUIRED' });
  });

  it('protects system roles, in-use roles, and ADMIN core permissions', async () => {
    const systemPorts = makeRolesPorts({
      findRoleById: vi.fn().mockResolvedValue(makeRole({ isSystem: true })),
    });

    await expect(rolesService.deleteSystemRole('1', systemPorts)).rejects.toMatchObject({
      code: 'PROTECTED_ROLE',
    });

    await expect(
      rolesService.updateSystemRole('1', { name: 'Admin', baseRole: 'student' }, systemPorts)
    ).rejects.toMatchObject({ code: 'PROTECTED_ROLE' });

    const inUsePorts = makeRolesPorts({
      findRoleById: vi.fn().mockResolvedValue(
        makeRole({ id: '4', code: 'CUSTOM', isSystem: false, userCount: 2 })
      ),
    });

    await expect(rolesService.deleteSystemRole('4', inUsePorts)).rejects.toMatchObject({
      code: 'ROLE_IN_USE',
    });

    const partialPerms: PermissionDTO[] = [
      {
        id: '1',
        code: PERMISSIONS.USERS_READ,
        name: 'View users',
        module: 'module1',
        description: null,
      },
    ];
    const stripPorts = makeRolesPorts({
      findRoleById: vi.fn().mockResolvedValue(makeRole({ code: 'ADMIN' })),
      findPermissionsByIds: vi.fn().mockResolvedValue(partialPerms),
    });

    await expect(
      rolesService.assignPermissionsToRole('1', ['1'], stripPorts)
    ).rejects.toMatchObject({ code: 'PROTECTED_ROLE' });

    const fullPerms: PermissionDTO[] = ADMIN_CORE_PERMISSIONS.map((code, idx) => ({
      id: String(idx + 1),
      code,
      name: code,
      module: 'module1',
      description: null,
    }));
    const okPorts = makeRolesPorts({
      findRoleById: vi.fn().mockResolvedValue(makeRole({ code: 'ADMIN' })),
      findPermissionsByIds: vi.fn().mockResolvedValue(fullPerms),
    });

    await expect(
      rolesService.assignPermissionsToRole(
        '1',
        fullPerms.map((p) => p.id),
        okPorts
      )
    ).resolves.toBeDefined();
  });
});
