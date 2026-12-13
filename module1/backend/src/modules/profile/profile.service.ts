import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import { hashPassword, verifyPassword } from '@/common/utils/password';
import type {
  UpdatePasswordInput,
  UpdateProfileInput,
} from '@/common/validations/profile.schema';
import { UsersRepository } from '@/modules/users/users.repository';

@Injectable()
export class ProfileService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async updateProfile(
    userIdRaw: string,
    input: UpdateProfileInput
  ): Promise<AuthUserDTO> {
    const userId = parseBigIntId(userIdRaw, 'userId');
    return this.usersRepository.updateUserProfile(userId, {
      fullName: input.fullName,
      faculty: input.faculty,
      className: input.className,
    });
  }

  async updatePassword(
    userIdRaw: string,
    input: UpdatePasswordInput
  ): Promise<void> {
    const userId = parseBigIntId(userIdRaw, 'userId');
    const currentHash = await this.usersRepository.findUserPasswordHashById(userId);
    if (!currentHash) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found');
    }

    const isMatch = await verifyPassword(input.currentPassword, currentHash);
    if (!isMatch) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'CURRENT_PASSWORD_INCORRECT',
        'Current password is incorrect'
      );
    }

    const nextHash = await hashPassword(input.newPassword);
    await this.usersRepository.updateUserPassword(userId, nextHash);
  }
}
