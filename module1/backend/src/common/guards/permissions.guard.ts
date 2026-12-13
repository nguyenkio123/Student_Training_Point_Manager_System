import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasRequiredPermissions } from '@/common/constants/permissions';
import {
  PERMISSIONS_METADATA_KEY,
  type PermissionRequirement,
} from '@/common/decorators/permissions.decorator';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';

export function assertPermissionsRequirement(
  user: AuthUserDTO | undefined,
  requirement?: PermissionRequirement
): boolean {
  if (!requirement || requirement.codes.length === 0) {
    return true;
  }

  if (!user) {
    throw new AppException(
      HttpStatus.UNAUTHORIZED,
      'UNAUTHORIZED',
      'Authentication required'
    );
  }

  if (!hasRequiredPermissions(user.permissions, requirement.codes, requirement.mode)) {
    throw new AppException(
      HttpStatus.FORBIDDEN,
      'FORBIDDEN',
      'Insufficient permissions'
    );
  }

  return true;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requirement = this.reflector.getAllAndOverride<PermissionRequirement | undefined>(
      PERMISSIONS_METADATA_KEY,
      [context.getHandler(), context.getClass()]
    );

    const request = context.switchToHttp().getRequest<{ user?: AuthUserDTO }>();
    return assertPermissionsRequirement(request.user, requirement);
  }
}
