import { redirect } from 'next/navigation';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { EventsManager } from '@/components/events/events-manager';
import { fetchEventMetaServer, fetchEventsServer, getCurrentUser } from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function EventsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.EVENTS_READ)) {
    return <ForbiddenCard />;
  }

  const [eventsResult, eventMeta] = await Promise.all([
    fetchEventsServer({ page: 1, pageSize: 10 }),
    fetchEventMetaServer(),
  ]);

  return (
    <EventsManager
      initialEvents={eventsResult.items}
      initialMeta={{
        total: eventsResult.total,
        page: eventsResult.page,
        pageSize: eventsResult.pageSize,
        totalPages: eventsResult.totalPages,
      }}
      eventMeta={eventMeta}
    />
  );
}
