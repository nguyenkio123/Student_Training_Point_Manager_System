import { redirect } from 'next/navigation';
import { MyRegistrations } from '@/components/events/my-registrations';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { fetchMyRegistrationsServer, getCurrentUser } from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function MyEventsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.REGISTRATIONS_CREATE)) {
    return <ForbiddenCard />;
  }

  const registrations = await fetchMyRegistrationsServer();
  return <MyRegistrations registrations={registrations} />;
}
