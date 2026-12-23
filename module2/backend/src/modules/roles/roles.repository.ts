import { Injectable } from '@nestjs/common';
import { Prisma, user_role } from '@prisma/client';
import type { BaseRole, PermissionDTO, RoleDTO } from '@/common/types/auth.types';
import { PrismaService } from '@/modules/prisma/prisma.service';

const roleWithRelationsSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  base_role: true,
  is_system: true,
  created_at: true,
  updated_at: true,
  _count: {
    select: {
      users: true,
      role_permissions: true,
    },
  },
  role_permissions: {
    select: {
      permission_id: true,
      permissions: {
        select: {
          id: true,
          code: true,
          name: true,
          module: true,
          description: true,
        },
      },
    },
    orderBy: {
      permission_id: 'asc' as const,
    },
  },
} satisfies Prisma.system_rolesSelect;

type RoleRow = Prisma.system_rolesGetPayload<{
  select: typeof roleWithRelationsSelect;
}>;

function toRoleDTO(row: RoleRow, includePermissions: boolean): RoleDTO {
  const permissions: PermissionDTO[] = row.role_permissions.map((rp) => ({
    id: rp.permissions.id.toString(),
    code: rp.permissions.code,
    name: rp.permissions.name,
    module: rp.permissions.module,
    description: rp.permissions.description,
  }));

  return {
    id: row.id.toString(),
    code: row.code,
    name: row.name,
    description: row.description,
    baseRole: row.base_role as BaseRole,
    isSystem: row.is_system,
    userCount: row._count.users,
    permissionCount: row._count.role_permissions,
    permissionIds: permissions.map((p) => p.id),
    ...(includePermissions ? { permissions } : {}),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

@Injectable()
export class RolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listRoles(): Promise<RoleDTO[]> {
    const rows = await this.prisma.system_roles.findMany({
      select: roleWithRelationsSelect,
      orderBy: [{ is_system: 'desc' }, { id: 'asc' }],
    });
    return rows.map((row) => toRoleDTO(row, false));
  }

  async findRoleById(id: bigint): Promise<RoleDTO | null> {
    const row = await this.prisma.system_roles.findUnique({
      where: { id },
      select: roleWithRelationsSelect,
    });
    return row ? toRoleDTO(row, true) : null;
  }

  async findRoleByCode(code: string): Promise<RoleDTO | null> {
    const row = await this.prisma.system_roles.findUnique({
      where: { code },
      select: roleWithRelationsSelect,
    });
    return row ? toRoleDTO(row, true) : null;
  }

  async createRole(input: {
    code: string;
    name: string;
    description?: string | null;
    baseRole: BaseRole;
    permissionIds: bigint[];
  }): Promise<RoleDTO> {
    const created = await this.prisma.$transaction(async (tx) => {
      const role = await tx.system_roles.create({
        data: {
          code: input.code,
          name: input.name,
          description: input.description ?? null,
          base_role: input.baseRole as user_role,
          is_system: false,
        },
        select: { id: true },
      });

      if (input.permissionIds.length > 0) {
        await tx.role_permissions.createMany({
          data: input.permissionIds.map((permission_id) => ({
            role_id: role.id,
            permission_id,
          })),
          skipDuplicates: true,
        });
      }

      return tx.system_roles.findUniqueOrThrow({
        where: { id: role.id },
        select: roleWithRelationsSelect,
      });
    });

    return toRoleDTO(created, true);
  }

  async updateRole(
    id: bigint,
    input: {
      name: string;
      description?: string | null;
      baseRole?: BaseRole;
    }
  ): Promise<RoleDTO> {
    const updated = await this.prisma.system_roles.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description !== undefined ? input.description : undefined,
        base_role: input.baseRole ? (input.baseRole as user_role) : undefined,
        updated_at: new Date(),
      },
      select: roleWithRelationsSelect,
    });

    return toRoleDTO(updated, true);
  }

  async deleteRole(id: bigint): Promise<void> {
    await this.prisma.system_roles.delete({
      where: { id },
    });
  }

  async replaceRolePermissions(
    roleId: bigint,
    permissionIds: bigint[]
  ): Promise<RoleDTO> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.role_permissions.deleteMany({
        where: { role_id: roleId },
      });

      if (permissionIds.length > 0) {
        await tx.role_permissions.createMany({
          data: permissionIds.map((permission_id) => ({
            role_id: roleId,
            permission_id,
          })),
          skipDuplicates: true,
        });
      }

      return tx.system_roles.update({
        where: { id: roleId },
        data: { updated_at: new Date() },
        select: roleWithRelationsSelect,
      });
    });

    return toRoleDTO(updated, true);
  }
}
