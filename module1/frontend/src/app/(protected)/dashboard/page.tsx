import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowRight,
  Lock,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { fetchDashboardStats, getCurrentUser } from '@/lib/api/server';
import {
  PERMISSION_CATALOG,
  PERMISSION_GROUPS,
  PERMISSIONS,
  hasRequiredPermissions,
} from '@/lib/rbac/permissions';

const MODULE_ORDER = ['module1', 'module2', 'module3', 'module4'] as const;

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const t = await getTranslations();
  const canViewAdminStats = hasRequiredPermissions(
    user.permissions,
    [PERMISSIONS.USERS_READ, PERMISSIONS.ROLES_READ],
    'any'
  );
  const canManageUsers = hasRequiredPermissions(
    user.permissions,
    PERMISSIONS.USERS_READ
  );
  const canManageRoles = hasRequiredPermissions(
    user.permissions,
    PERMISSIONS.ROLES_READ
  );

  const stats = canViewAdminStats ? await fetchDashboardStats() : null;
  const userPermissionSet = new Set(user.permissions);

  const activeRate =
    stats && stats.totalUsers > 0
      ? Math.round((stats.activeUsers / stats.totalUsers) * 100)
      : 0;

  const totalByBaseRole = stats
    ? stats.usersByBaseRole.admin +
      stats.usersByBaseRole.manager +
      stats.usersByBaseRole.student
    : 0;

  const pct = (count: number) =>
    totalByBaseRole > 0 ? Math.round((count / totalByBaseRole) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t('dashboard.welcome', { name: user.fullName })}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('dashboard.module1Ready')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{user.role.name}</Badge>
          <Badge variant="info" className="tabular-nums">
            {t('dashboard.permissionCoverage', {
              granted: user.permissions.length,
              total: PERMISSION_CATALOG.length,
            })}
          </Badge>
          <Button
            render={<Link href="/profile" />}
            nativeButton={false}
            variant="outline"
            size="sm"
            className="cursor-pointer"
          >
            <UserCog className="size-4" />
            <span>{t('nav.profile')}</span>
          </Button>
        </div>
      </div>

      {stats && (
        <div className="space-y-4">
          <div className="grid divide-y rounded-xl border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <div className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t('dashboard.totalUsers')}</span>
                <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users className="size-3.5" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">
                {stats.totalUsers}
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t('dashboard.activeUsers')}</span>
                <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  <UserCheck className="size-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">
                  {stats.activeUsers}
                </span>
                <span className="text-xs font-medium text-emerald-700 tabular-nums dark:text-emerald-300">
                  {activeRate}%
                </span>
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t('dashboard.lockedUsers')}</span>
                <span className="flex size-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300">
                  <Lock className="size-3.5" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">
                {stats.lockedUsers}
              </div>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t('dashboard.totalRoles')}</span>
                <span className="flex size-7 items-center justify-center rounded-lg bg-blue-500/12 text-blue-700 dark:text-blue-300">
                  <ShieldCheck className="size-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">
                  {stats.totalRoles}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t('dashboard.customRolesCount', { count: stats.customRoles })}
                </span>
              </div>
            </div>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {t('dashboard.accountDistribution')}
                  </CardTitle>
                  <CardDescription>{t('dashboard.roleBreakdown')}</CardDescription>
                </div>
                <Badge variant="success" className="tabular-nums">
                  {t('dashboard.activeRate')}: {activeRate}%
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                {stats.usersByBaseRole.admin > 0 && (
                  <div
                    className="h-full bg-[var(--chart-1)] transition-all"
                    style={{ width: `${pct(stats.usersByBaseRole.admin)}%` }}
                  />
                )}
                {stats.usersByBaseRole.manager > 0 && (
                  <div
                    className="h-full bg-[var(--chart-2)] transition-all"
                    style={{ width: `${pct(stats.usersByBaseRole.manager)}%` }}
                  />
                )}
                {stats.usersByBaseRole.student > 0 && (
                  <div
                    className="h-full bg-[var(--chart-5)] transition-all"
                    style={{ width: `${pct(stats.usersByBaseRole.student)}%` }}
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[var(--chart-1)]" />
                  <span className="text-muted-foreground">{t('baseRoles.admin')}:</span>
                  <span className="font-semibold tabular-nums">
                    {stats.usersByBaseRole.admin}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[var(--chart-2)]" />
                  <span className="text-muted-foreground">{t('baseRoles.manager')}:</span>
                  <span className="font-semibold tabular-nums">
                    {stats.usersByBaseRole.manager}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[var(--chart-5)]" />
                  <span className="text-muted-foreground">{t('baseRoles.student')}:</span>
                  <span className="font-semibold tabular-nums">
                    {stats.usersByBaseRole.student}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-base font-semibold">{t('dashboard.quickActions')}</h2>
          <div className="divide-y rounded-xl border bg-card">
            <Link
              href="/profile"
              className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-muted/40"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <UserCog className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium">{t('dashboard.goProfile')}</p>
                  <p className="text-xs text-muted-foreground">
                    {t('dashboard.goProfileDesc')}
                  </p>
                </div>
              </div>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>

            {canManageUsers && (
              <Link
                href="/admin/users"
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/12 text-blue-700 dark:text-blue-300">
                    <Users className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{t('dashboard.goUsers')}</p>
                    <p className="text-xs text-muted-foreground">
                      {t('dashboard.goUsersDesc')}
                    </p>
                  </div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            )}

            {canManageRoles && (
              <Link
                href="/admin/roles"
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{t('dashboard.goRoles')}</p>
                    <p className="text-xs text-muted-foreground">
                      {t('dashboard.goRolesDesc')}
                    </p>
                  </div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            )}
          </div>
        </div>

        <div className="space-y-3 lg:col-span-7">
          <h2 className="text-base font-semibold">{t('dashboard.myPermissions')}</h2>
          <Card>
            <CardContent className="space-y-4 pt-5">
              {MODULE_ORDER.map((modKey) => {
                const perms = PERMISSION_GROUPS[modKey].filter((p) =>
                  userPermissionSet.has(p.code)
                );
                if (perms.length === 0) return null;
                return (
                  <div key={modKey} className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t(`permissions.${modKey}`)}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {perms.map((p) => (
                        <Badge key={p.code} variant="outline" className="font-normal">
                          {t(`permissions.items.${p.labelKey}`)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
