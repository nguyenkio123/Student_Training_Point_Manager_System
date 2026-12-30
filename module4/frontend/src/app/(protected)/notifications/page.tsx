import { redirect } from 'next/navigation';
import { NotificationsList } from '@/components/notifications/notifications-list';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { getCurrentUser } from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.NOTIFICATIONS_READ)) {
    return <ForbiddenCard />;
  }

  return <NotificationsList />;
}
