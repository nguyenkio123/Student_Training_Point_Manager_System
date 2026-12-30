import { HttpStatus, Injectable } from '@nestjs/common';
import { ADMIN_CORE_PERMISSIONS } from '@/common/constants/permissions';
import { AppException } from '@/common/errors/app.exception';
import type { RoleDTO } from '@/common/types/auth.types';
import { parseBigIntId, parseBigIntIds } from '@/common/utils/bigint';
import type {
  CreateRoleInput,
  UpdateRoleInput,
} from '@/common/validations/role.schema';
import { PermissionsRepository } from '@/modules/permissions/permissions.repository';
import { RolesRepository } from './roles.repository';

export interface RolesServicePorts {
  findRoleById: Pick<RolesRepository, 'findRoleById'>['findRoleById'];
  findPermissionsByIds: Pick<PermissionsRepository, 'findPermissionsByIds'>['findPermissionsByIds'];
  createRole: Pick<RolesRepository, 'createRole'>['createRole'];
  updateRole: Pick<RolesRepository, 'updateRole'>['updateRole'];
  deleteRole: Pick<RolesRepository, 'deleteRole'>['deleteRole'];
  replaceRolePermissions: Pick<RolesRepository, 'replaceRolePermissions'>['replaceRolePermissions'];
}

@Injectable()
export class RolesService {
  constructor(
    private readonly rolesRepository: RolesRepository,
    private readonly permissionsRepository: PermissionsRepository
  ) {}

  private getDefaultPorts(): RolesServicePorts {
    return {
      findRoleById: (id) => this.rolesRepository.findRoleById(id),
      findPermissionsByIds: (ids) => this.permissionsRepository.findPermissionsByIds(ids),
      createRole: (input) => this.rolesRepository.createRole(input),
      updateRole: (id, input) => this.rolesRepository.updateRole(id, input),
      deleteRole: (id) => this.rolesRepository.deleteRole(id),
      replaceRolePermissions: (roleId, permissionIds) =>
        this.rolesRepository.replaceRolePermissions(roleId, permissionIds),
    };
  }

  async listRoles(): Promise<RoleDTO[]> {
    return this.rolesRepository.listRoles();
  }

  async getRoleById(roleIdRaw: string): Promise<RoleDTO> {
    const roleId = parseBigIntId(roleIdRaw, 'id');
    const role = await this.rolesRepository.findRoleById(roleId);
    if (!role) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Role not found');
    }
    return role;
  }

  async createSystemRole(
    input: CreateRoleInput,
    ports: RolesServicePorts = this.getDefaultPorts()
  ): Promise<RoleDTO> {
    const permissionIds = parseBigIntIds(input.permissionIds ?? [], 'permissionIds');
    if (permissionIds.length > 0) {
      const found = await ports.findPermissionsByIds(permissionIds);
      if (found.length !== permissionIds.length) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'VALIDATION_ERROR',
          'One or more permission IDs do not exist'
        );
      }
    }

    return ports.createRole({
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      baseRole: input.baseRole,
      permissionIds,
    });
  }

  async updateSystemRole(
    roleIdRaw: string,
    input: UpdateRoleInput,
    ports: RolesServicePorts = this.getDefaultPorts()
  ): Promise<RoleDTO> {
    const roleId = parseBigIntId(roleIdRaw, 'id');
    const existing = await ports.findRoleById(roleId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Role not found');
    }

    if (existing.isSystem && input.baseRole && input.baseRole !== existing.baseRole) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'PROTECTED_ROLE',
        'Cannot change the base role of a protected system role'
      );
    }

    return ports.updateRole(roleId, {
      name: input.name,
      description: input.description,
      baseRole: existing.isSystem ? undefined : input.baseRole,
    });
  }

  async deleteSystemRole(
    roleIdRaw: string,
    ports: RolesServicePorts = this.getDefaultPorts()
  ): Promise<void> {
    const roleId = parseBigIntId(roleIdRaw, 'id');
    const existing = await ports.findRoleById(roleId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Role not found');
    }

    if (existing.isSystem) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'PROTECTED_ROLE',
        'Cannot delete a system role'
      );
    }

    if (existing.userCount > 0) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'ROLE_IN_USE',
        'Cannot delete a role that is still assigned to users'
      );
    }

    await ports.deleteRole(roleId);
  }

  async assignPermissionsToRole(
    roleIdRaw: string,
    permissionIdsRaw: readonly string[],
    ports: RolesServicePorts = this.getDefaultPorts()
  ): Promise<RoleDTO> {
    const roleId = parseBigIntId(roleIdRaw, 'id');
    const existing = await ports.findRoleById(roleId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Role not found');
    }

    const permissionIds = parseBigIntIds(permissionIdsRaw, 'permissionIds');
    const validPermissions = await ports.findPermissionsByIds(permissionIds);
    if (validPermissions.length !== permissionIds.length) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'One or more permission IDs do not exist'
      );
    }

    if (existing.code === 'ADMIN') {
      const nextCodeSet = new Set(validPermissions.map((p) => p.code));
      const missingCore = ADMIN_CORE_PERMISSIONS.filter((code) => !nextCodeSet.has(code));
      if (missingCore.length > 0) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'PROTECTED_ROLE',
          'Cannot remove core governance permissions from ADMIN role'
        );
      }
    }

    return ports.replaceRolePermissions(roleId, permissionIds);
  }
}
