import { redirect } from 'next/navigation';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { RolesManager } from '@/components/roles/roles-manager';
import {
  fetchPermissionsServer,
  fetchRolesServer,
  getCurrentUser,
} from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function AdminRolesPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.ROLES_READ)) {
    return <ForbiddenCard />;
  }

  const [roles, permissions] = await Promise.all([
    fetchRolesServer(),
    fetchPermissionsServer(),
  ]);

  return <RolesManager initialRoles={roles} permissions={permissions} />;
}
