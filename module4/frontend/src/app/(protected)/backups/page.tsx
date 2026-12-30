import { redirect } from 'next/navigation';
import { BackupsPanel } from '@/components/backups/backups-panel';
import { ForbiddenCard } from '@/components/layout/forbidden-card';
import { getCurrentUser } from '@/lib/api/server';
import { PERMISSIONS, hasRequiredPermissions } from '@/lib/rbac/permissions';

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  if (!hasRequiredPermissions(user.permissions, PERMISSIONS.SYSTEM_BACKUP_RESTORE) || user.baseRole !== 'admin') {
    return <ForbiddenCard />;
  }

  return <BackupsPanel />;
}
