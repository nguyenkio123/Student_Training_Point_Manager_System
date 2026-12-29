import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { verifyPassword } from '@/common/utils/password';
import type { LoginInput } from '@/common/validations/auth.schema';
import { UsersRepository } from '@/modules/users/users.repository';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly jwtService: JwtService
  ) {}

  async login(input: LoginInput): Promise<{ user: AuthUserDTO; token: string }> {
    const creds = await this.usersRepository.findUserCredentialsByIdentifier(
      input.identifier
    );
    if (!creds) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid credentials'
      );
    }

    const isPasswordValid = await verifyPassword(input.password, creds.passwordHash);
    if (!isPasswordValid) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid credentials'
      );
    }

    if (!creds.isActive) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_LOCKED',
        'Account is locked'
      );
    }

    const authUser = await this.usersRepository.findAuthUserById(creds.id);
    if (!authUser) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Invalid credentials'
      );
    }

    const token = await this.jwtService.signAsync({
      sub: authUser.id,
      email: authUser.email,
    });

    return { user: authUser, token };
  }
}
