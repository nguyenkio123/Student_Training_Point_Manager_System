import { redirect } from 'next/navigation';
import { ReportsPanel } from '@/components/reports/reports-panel';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { getCurrentUser } from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.REPORTS_EXPORT) || user.baseRole === 'student') {
    return <ForbiddenCard />;
  }

  return <ReportsPanel />;
}
