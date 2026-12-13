import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '@/common/errors/app.exception';
import type { PaginatedResult, UserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import { generateTemporaryPassword, hashPassword } from '@/common/utils/password';
import type {
  AdminResetPasswordInput,
  CreateUserInput,
  UpdateUserInput,
  UserQueryInput,
} from '@/common/validations/user.schema';
import { RolesRepository } from '@/modules/roles/roles.repository';
import { UsersRepository } from './users.repository';

export interface UsersServicePorts {
  findRoleById: Pick<RolesRepository, 'findRoleById'>['findRoleById'];
  findUserById: Pick<UsersRepository, 'findUserById'>['findUserById'];
  countActiveAdmins: Pick<UsersRepository, 'countActiveAdmins'>['countActiveAdmins'];
  createUser: Pick<UsersRepository, 'createUser'>['createUser'];
  updateUserAdmin: Pick<UsersRepository, 'updateUserAdmin'>['updateUserAdmin'];
  updateUserStatus: Pick<UsersRepository, 'updateUserStatus'>['updateUserStatus'];
  updateUserPassword: Pick<UsersRepository, 'updateUserPassword'>['updateUserPassword'];
  deleteUser: Pick<UsersRepository, 'deleteUser'>['deleteUser'];
}

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly rolesRepository: RolesRepository
  ) {}

  private getDefaultPorts(): UsersServicePorts {
    return {
      findRoleById: (id) => this.rolesRepository.findRoleById(id),
      findUserById: (id) => this.usersRepository.findUserById(id),
      countActiveAdmins: () => this.usersRepository.countActiveAdmins(),
      createUser: (data) => this.usersRepository.createUser(data),
      updateUserAdmin: (id, data) => this.usersRepository.updateUserAdmin(id, data),
      updateUserStatus: (id, isActive) => this.usersRepository.updateUserStatus(id, isActive),
      updateUserPassword: (id, hash) => this.usersRepository.updateUserPassword(id, hash),
      deleteUser: (id) => this.usersRepository.deleteUser(id),
    };
  }

  async listUsers(query: UserQueryInput): Promise<PaginatedResult<UserDTO>> {
    return this.usersRepository.listUsers(query);
  }

  async getUserById(idRaw: string): Promise<UserDTO> {
    const userId = parseBigIntId(idRaw, 'id');
    const user = await this.usersRepository.findUserById(userId);
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found');
    }
    return user;
  }

  async createUserAccount(
    input: CreateUserInput,
    ports: UsersServicePorts = this.getDefaultPorts()
  ): Promise<UserDTO> {
    const roleId = parseBigIntId(input.roleId, 'roleId');
    const role = await ports.findRoleById(roleId);
    if (!role) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Target role not found');
    }

    const studentCode = input.studentCode ?? null;
    if (role.baseRole === 'student' && !studentCode) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'STUDENT_CODE_REQUIRED',
        'Student code is required for student accounts'
      );
    }

    const passwordHash = await hashPassword(input.password);
    return ports.createUser({
      email: input.email,
      fullName: input.fullName,
      studentCode,
      faculty: input.faculty ?? null,
      className: input.className ?? null,
      passwordHash,
      baseRole: role.baseRole,
      roleId,
      isActive: input.isActive,
    });
  }

  async updateUserAccount(
    targetUserIdRaw: string,
    input: UpdateUserInput,
    ports: UsersServicePorts = this.getDefaultPorts()
  ): Promise<UserDTO> {
    const targetUserId = parseBigIntId(targetUserIdRaw, 'id');
    const existing = await ports.findUserById(targetUserId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found');
    }

    let nextBaseRole = existing.baseRole;
    let nextRoleId: bigint | undefined;

    if (input.roleId !== undefined) {
      const parsedRoleId = parseBigIntId(input.roleId, 'roleId');
      const targetRole = await ports.findRoleById(parsedRoleId);
      if (!targetRole) {
        throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Target role not found');
      }

      if (
        existing.baseRole === 'admin' &&
        existing.isActive &&
        targetRole.baseRole !== 'admin'
      ) {
        const activeAdmins = await ports.countActiveAdmins();
        if (activeAdmins <= 1) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'LAST_ADMIN_REQUIRED',
            'Cannot demote the last active administrator'
          );
        }
      }

      nextBaseRole = targetRole.baseRole;
      nextRoleId = parsedRoleId;
    }

    const effectiveStudentCode =
      input.studentCode !== undefined ? input.studentCode : existing.studentCode;

    if (nextBaseRole === 'student' && !effectiveStudentCode) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'STUDENT_CODE_REQUIRED',
        'Student code is required for student accounts'
      );
    }

    return ports.updateUserAdmin(targetUserId, {
      email: input.email,
      fullName: input.fullName,
      studentCode: input.studentCode,
      faculty: input.faculty,
      className: input.className,
      ...(nextRoleId !== undefined ? { baseRole: nextBaseRole, roleId: nextRoleId } : {}),
    });
  }

  async toggleUserAccountStatus(
    actorUserId: string,
    targetUserIdRaw: string,
    isActive: boolean,
    ports: UsersServicePorts = this.getDefaultPorts()
  ): Promise<UserDTO> {
    const targetUserId = parseBigIntId(targetUserIdRaw, 'id');
    if (actorUserId === targetUserId.toString() && !isActive) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'CANNOT_LOCK_SELF',
        'Cannot lock your own account'
      );
    }

    const existing = await ports.findUserById(targetUserId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found');
    }

    if (existing.baseRole === 'admin' && existing.isActive && !isActive) {
      const activeAdmins = await ports.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'LAST_ADMIN_REQUIRED',
          'Cannot lock the last active administrator'
        );
      }
    }

    return ports.updateUserStatus(targetUserId, isActive);
  }

  async deleteUserAccount(
    actorUserId: string,
    targetUserIdRaw: string,
    ports: UsersServicePorts = this.getDefaultPorts()
  ): Promise<void> {
    const targetUserId = parseBigIntId(targetUserIdRaw, 'id');
    if (actorUserId === targetUserId.toString()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'CANNOT_DELETE_SELF',
        'Cannot delete your own account'
      );
    }

    const existing = await ports.findUserById(targetUserId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found');
    }

    if (existing.baseRole === 'admin' && existing.isActive) {
      const activeAdmins = await ports.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'LAST_ADMIN_REQUIRED',
          'Cannot delete the last active administrator'
        );
      }
    }

    await ports.deleteUser(targetUserId);
  }

  async resetUserAccountPassword(
    targetUserIdRaw: string,
    input: AdminResetPasswordInput,
    ports: UsersServicePorts = this.getDefaultPorts()
  ): Promise<{ userId: string; temporaryPassword: string }> {
    const targetUserId = parseBigIntId(targetUserIdRaw, 'id');
    const existing = await ports.findUserById(targetUserId);
    if (!existing) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found');
    }

    const nextPlainPassword = input.autoGenerate
      ? generateTemporaryPassword(12)
      : input.password;

    if (!nextPlainPassword) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Password is required'
      );
    }

    const passwordHash = await hashPassword(nextPlainPassword);
    await ports.updateUserPassword(targetUserId, passwordHash);

    return {
      userId: targetUserId.toString(),
      temporaryPassword: nextPlainPassword,
    };
  }
}
