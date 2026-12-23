import { redirect } from 'next/navigation';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { UsersManager } from '@/components/users/users-manager';
import {
  fetchRolesServer,
  fetchUsersServer,
  getCurrentUser,
} from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.USERS_READ)) {
    return <ForbiddenCard />;
  }

  const [usersResult, roles] = await Promise.all([
    fetchUsersServer({ page: 1, pageSize: 10 }),
    fetchRolesServer(),
  ]);

  return (
    <UsersManager
      initialUsers={usersResult.items}
      initialMeta={{
        total: usersResult.total,
        page: usersResult.page,
        pageSize: usersResult.pageSize,
        totalPages: usersResult.totalPages,
      }}
      initialRoles={roles}
    />
  );
}
