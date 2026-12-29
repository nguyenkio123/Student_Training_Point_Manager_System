import { notFound, redirect } from 'next/navigation';
import { EventDetail } from '@/components/events/event-detail';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import {
  fetchEventMetaServer,
  fetchEventRegistrationsServer,
  fetchEventServer,
  getCurrentUser,
} from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const user = await getCurrentUser();
  if (!user) redirect('/login');

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.EVENTS_READ)) {
    return <ForbiddenCard />;
  }

  const [event, eventMeta] = await Promise.all([fetchEventServer(id), fetchEventMetaServer()]);
  if (!event) notFound();

  const canManageRegistrations =
    hasRequiredPermissions(user.permissions, PERMISSIONS.REGISTRATIONS_MANAGE) &&
    (user.baseRole === 'admin' || event.manager.id === user.id);

  const registrations = canManageRegistrations ? await fetchEventRegistrationsServer(id) : [];

  return (
    <EventDetail
      event={event}
      eventMeta={eventMeta}
      registrations={registrations}
      canManageRegistrations={canManageRegistrations}
    />
  );
}
