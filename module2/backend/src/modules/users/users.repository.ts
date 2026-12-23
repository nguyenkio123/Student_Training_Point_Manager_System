import { Injectable } from '@nestjs/common';
import { Prisma, user_role } from '@prisma/client';
import type {
  AuthUserDTO,
  BaseRole,
  DashboardStatsDTO,
  PaginatedResult,
  RoleSummaryDTO,
  UserDTO,
} from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import type { UserQueryInput } from '@/common/validations/user.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';

const safeUserSelect = {
  id: true,
  student_code: true,
  full_name: true,
  email: true,
  role: true,
  faculty: true,
  class_name: true,
  is_active: true,
  created_at: true,
  updated_at: true,
  custom_role_id: true,
  system_roles: {
    select: {
      id: true,
      code: true,
      name: true,
      base_role: true,
      is_system: true,
      role_permissions: {
        select: {
          permissions: {
            select: {
              code: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.usersSelect;

type SafeUserRow = Prisma.usersGetPayload<{
  select: typeof safeUserSelect;
}>;

const BASE_ROLE_CODE_MAP: Record<BaseRole, string> = {
  admin: 'ADMIN',
  manager: 'MANAGER',
  student: 'STUDENT',
};

function stripPermissions(authUser: AuthUserDTO): UserDTO {
  const { permissions: _permissions, ...user } = authUser;
  void _permissions;
  return user;
}

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveFallbackRole(baseRole: BaseRole): Promise<{
    role: RoleSummaryDTO;
    permissions: string[];
  }> {
    const fallback = await this.prisma.system_roles.findUnique({
      where: { code: BASE_ROLE_CODE_MAP[baseRole] },
      select: {
        id: true,
        code: true,
        name: true,
        base_role: true,
        is_system: true,
        role_permissions: {
          select: {
            permissions: {
              select: { code: true },
            },
          },
        },
      },
    });

    if (!fallback) {
      return {
        role: {
          id: '0',
          code: BASE_ROLE_CODE_MAP[baseRole],
          name: BASE_ROLE_CODE_MAP[baseRole],
          baseRole,
          isSystem: true,
        },
        permissions: [],
      };
    }

    return {
      role: {
        id: fallback.id.toString(),
        code: fallback.code,
        name: fallback.name,
        baseRole: fallback.base_role as BaseRole,
        isSystem: fallback.is_system,
      },
      permissions: fallback.role_permissions.map((rp) => rp.permissions.code),
    };
  }

  private async mapSafeUserRow(row: SafeUserRow): Promise<AuthUserDTO> {
    let roleSummary: RoleSummaryDTO;
    let permissions: string[];

    if (row.system_roles) {
      roleSummary = {
        id: row.system_roles.id.toString(),
        code: row.system_roles.code,
        name: row.system_roles.name,
        baseRole: row.system_roles.base_role as BaseRole,
        isSystem: row.system_roles.is_system,
      };
      permissions = row.system_roles.role_permissions.map((rp) => rp.permissions.code);
    } else {
      const resolved = await this.resolveFallbackRole(row.role as BaseRole);
      roleSummary = resolved.role;
      permissions = resolved.permissions;
    }

    return {
      id: row.id.toString(),
      email: row.email,
      studentCode: row.student_code,
      fullName: row.full_name,
      faculty: row.faculty,
      className: row.class_name,
      isActive: row.is_active,
      status: row.is_active ? 'active' : 'locked',
      baseRole: row.role as BaseRole,
      role: roleSummary,
      permissions,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async findAuthUserById(id: bigint): Promise<AuthUserDTO | null> {
    const row = await this.prisma.users.findUnique({
      where: { id },
      select: safeUserSelect,
    });
    if (!row) return null;
    return this.mapSafeUserRow(row);
  }

  async findUserCredentialsByIdentifier(identifier: string): Promise<{
    id: bigint;
    email: string;
    passwordHash: string;
    isActive: boolean;
  } | null> {
    const trimmed = identifier.trim();
    const row = await this.prisma.users.findFirst({
      where: {
        OR: [
          { email: { equals: trimmed, mode: 'insensitive' } },
          { student_code: { equals: trimmed, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        email: true,
        password_hash: true,
        is_active: true,
      },
    });

    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      passwordHash: row.password_hash,
      isActive: row.is_active,
    };
  }

  async findUserPasswordHashById(id: bigint): Promise<string | null> {
    const row = await this.prisma.users.findUnique({
      where: { id },
      select: { password_hash: true },
    });
    return row?.password_hash ?? null;
  }

  async findUserById(id: bigint): Promise<UserDTO | null> {
    const authUser = await this.findAuthUserById(id);
    return authUser ? stripPermissions(authUser) : null;
  }

  async listUsers(query: UserQueryInput): Promise<PaginatedResult<UserDTO>> {
    const andConditions: Prisma.usersWhereInput[] = [];

    if (query.search) {
      andConditions.push({
        OR: [
          { full_name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { student_code: { contains: query.search, mode: 'insensitive' } },
          { faculty: { contains: query.search, mode: 'insensitive' } },
          { class_name: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    if (query.status === 'active') {
      andConditions.push({ is_active: true });
    } else if (query.status === 'locked') {
      andConditions.push({ is_active: false });
    }

    if (query.roleId) {
      const roleBigInt = parseBigIntId(query.roleId, 'roleId');
      const roleRecord = await this.prisma.system_roles.findUnique({
        where: { id: roleBigInt },
        select: { is_system: true, base_role: true },
      });

      if (roleRecord?.is_system) {
        andConditions.push({
          OR: [
            { custom_role_id: roleBigInt },
            { custom_role_id: null, role: roleRecord.base_role },
          ],
        });
      } else {
        andConditions.push({ custom_role_id: roleBigInt });
      }
    }

    const where: Prisma.usersWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const skip = (query.page - 1) * query.pageSize;

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.users.count({ where }),
      this.prisma.users.findMany({
        where,
        select: safeUserSelect,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip,
        take: query.pageSize,
      }),
    ]);

    const items = await Promise.all(
      rows.map(async (row) => stripPermissions(await this.mapSafeUserRow(row)))
    );

    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async countActiveAdmins(): Promise<number> {
    return this.prisma.users.count({
      where: {
        is_active: true,
        role: 'admin',
      },
    });
  }

  async createUser(data: {
    email: string;
    fullName: string;
    studentCode: string | null;
    faculty: string | null;
    className: string | null;
    passwordHash: string;
    baseRole: BaseRole;
    roleId: bigint;
    isActive: boolean;
  }): Promise<UserDTO> {
    const row = await this.prisma.users.create({
      data: {
        email: data.email,
        full_name: data.fullName,
        student_code: data.studentCode,
        faculty: data.faculty,
        class_name: data.className,
        password_hash: data.passwordHash,
        role: data.baseRole as user_role,
        custom_role_id: data.roleId,
        is_active: data.isActive,
      },
      select: safeUserSelect,
    });

    return stripPermissions(await this.mapSafeUserRow(row));
  }

  async updateUserProfile(
    id: bigint,
    data: {
      fullName: string;
      faculty?: string | null;
      className?: string | null;
    }
  ): Promise<AuthUserDTO> {
    const row = await this.prisma.users.update({
      where: { id },
      data: {
        full_name: data.fullName,
        ...(data.faculty !== undefined ? { faculty: data.faculty } : {}),
        ...(data.className !== undefined ? { class_name: data.className } : {}),
      },
      select: safeUserSelect,
    });

    return this.mapSafeUserRow(row);
  }

  async updateUserPassword(id: bigint, passwordHash: string): Promise<void> {
    await this.prisma.users.update({
      where: { id },
      data: { password_hash: passwordHash },
    });
  }

  async updateUserAdmin(
    id: bigint,
    data: {
      email?: string;
      fullName?: string;
      studentCode?: string | null;
      faculty?: string | null;
      className?: string | null;
      baseRole?: BaseRole;
      roleId?: bigint;
    }
  ): Promise<UserDTO> {
    const row = await this.prisma.users.update({
      where: { id },
      data: {
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.fullName !== undefined ? { full_name: data.fullName } : {}),
        ...(data.studentCode !== undefined ? { student_code: data.studentCode } : {}),
        ...(data.faculty !== undefined ? { faculty: data.faculty } : {}),
        ...(data.className !== undefined ? { class_name: data.className } : {}),
        ...(data.baseRole !== undefined ? { role: data.baseRole as user_role } : {}),
        ...(data.roleId !== undefined ? { custom_role_id: data.roleId } : {}),
      },
      select: safeUserSelect,
    });

    return stripPermissions(await this.mapSafeUserRow(row));
  }

  async updateUserStatus(id: bigint, isActive: boolean): Promise<UserDTO> {
    const row = await this.prisma.users.update({
      where: { id },
      data: { is_active: isActive },
      select: safeUserSelect,
    });

    return stripPermissions(await this.mapSafeUserRow(row));
  }

  async deleteUser(id: bigint): Promise<void> {
    await this.prisma.users.delete({
      where: { id },
    });
  }

  async getDashboardStats(): Promise<DashboardStatsDTO> {
    const [
      totalUsers,
      activeUsers,
      lockedUsers,
      totalRoles,
      customRoles,
      adminUsers,
      managerUsers,
      studentUsers,
    ] = await this.prisma.$transaction([
      this.prisma.users.count(),
      this.prisma.users.count({ where: { is_active: true } }),
      this.prisma.users.count({ where: { is_active: false } }),
      this.prisma.system_roles.count(),
      this.prisma.system_roles.count({ where: { is_system: false } }),
      this.prisma.users.count({ where: { role: 'admin' } }),
      this.prisma.users.count({ where: { role: 'manager' } }),
      this.prisma.users.count({ where: { role: 'student' } }),
    ]);

    return {
      totalUsers,
      activeUsers,
      lockedUsers,
      totalRoles,
      customRoles,
      usersByBaseRole: {
        admin: adminUsers,
        manager: managerUsers,
        student: studentUsers,
      },
    };
  }
}
