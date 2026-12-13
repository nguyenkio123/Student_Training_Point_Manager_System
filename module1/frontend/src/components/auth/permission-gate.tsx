'use client';

import type { ReactNode } from 'react';
import { useOptionalAuth } from '@/components/providers/auth-provider';
import { hasRequiredPermissions } from '@/lib/rbac/permissions';

interface PermissionGateProps {
  userPermissions?: readonly string[];
  permission: string | readonly string[];
  mode?: 'all' | 'any';
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGate({
  userPermissions,
  permission,
  mode = 'all',
  fallback = null,
  children,
}: PermissionGateProps) {
  const auth = useOptionalAuth();
  const effectivePermissions = userPermissions ?? auth?.permissions ?? [];

  if (!hasRequiredPermissions(effectivePermissions, permission, mode)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
