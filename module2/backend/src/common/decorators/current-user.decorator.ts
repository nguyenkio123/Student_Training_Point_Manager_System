import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUserDTO } from '@/common/types/auth.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserDTO => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthUserDTO }>();
    return request.user;
  }
);
