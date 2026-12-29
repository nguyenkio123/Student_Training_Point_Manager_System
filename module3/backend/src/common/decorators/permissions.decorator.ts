import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_METADATA_KEY = 'required_permissions';

export interface PermissionRequirement {
  codes: string[];
  mode: 'all' | 'any';
}

export const RequirePermissions = (...codes: string[]) =>
  SetMetadata(PERMISSIONS_METADATA_KEY, {
    codes,
    mode: 'all',
  } satisfies PermissionRequirement);

export const RequireAnyPermission = (...codes: string[]) =>
  SetMetadata(PERMISSIONS_METADATA_KEY, {
    codes,
    mode: 'any',
  } satisfies PermissionRequirement);
