import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import { AUTH_COOKIE_NAME, clearAuthCookie } from '@/common/utils/cookie';
import { UsersRepository } from '@/modules/users/users.repository';

export interface JwtTokenPayload {
  sub: string;
  email: string;
}

export interface JwtAuthDeps {
  verifyToken: (token: string) => Promise<JwtTokenPayload | null>;
  findUserById: (id: bigint) => Promise<AuthUserDTO | null>;
  clearCookie: () => void;
}

export function extractTokenFromRequest(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}

export async function authenticateRequestToken(
  token: string | null,
  deps: JwtAuthDeps
): Promise<AuthUserDTO> {
  if (!token) {
    throw new AppException(
      HttpStatus.UNAUTHORIZED,
      'UNAUTHORIZED',
      'Authentication required'
    );
  }

  const payload = await deps.verifyToken(token);
  if (!payload || typeof payload.sub !== 'string') {
    throw new AppException(
      HttpStatus.UNAUTHORIZED,
      'UNAUTHORIZED',
      'Invalid or expired session'
    );
  }

  let userId: bigint;
  try {
    userId = parseBigIntId(payload.sub, 'sub');
  } catch {
    throw new AppException(
      HttpStatus.UNAUTHORIZED,
      'UNAUTHORIZED',
      'Invalid session subject'
    );
  }

  const user = await deps.findUserById(userId);
  if (!user) {
    deps.clearCookie();
    throw new AppException(
      HttpStatus.UNAUTHORIZED,
      'UNAUTHORIZED',
      'Account no longer exists'
    );
  }

  if (!user.isActive) {
    deps.clearCookie();
    throw new AppException(
      HttpStatus.FORBIDDEN,
      'ACCOUNT_LOCKED',
      'Account is locked'
    );
  }

  return user;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersRepository: UsersRepository
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: AuthUserDTO }>();
    const response = http.getResponse<Response>();

    const token = extractTokenFromRequest(request);

    const user = await authenticateRequestToken(token, {
      verifyToken: async (raw) => {
        try {
          return await this.jwtService.verifyAsync<JwtTokenPayload>(raw);
        } catch {
          return null;
        }
      },
      findUserById: (id) => this.usersRepository.findAuthUserById(id),
      clearCookie: () => clearAuthCookie(response),
    });

    request.user = user;
    return true;
  }
}
