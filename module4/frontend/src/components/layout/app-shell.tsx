'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Award,
  Bell,
  CalendarDays,
  ClipboardList,
  DatabaseBackup,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { ThemeSwitcher } from '@/components/layout/theme-switcher';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { useAuth } from '@/components/providers/auth-provider';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  labelKey?: string;
  label?: string;
  icon: typeof LayoutDashboard;
  permission?: string;
}

const MODULE_1_NAV: NavItem[] = [
  { href: '/dashboard', labelKey: 'dashboard', icon: LayoutDashboard },
  { href: '/profile', labelKey: 'profile', icon: UserCog },
  {
    href: '/admin/users',
    labelKey: 'users',
    icon: Users,
    permission: PERMISSIONS.USERS_READ,
  },
  {
    href: '/admin/roles',
    labelKey: 'roles',
    icon: ShieldCheck,
    permission: PERMISSIONS.ROLES_READ,
  },
];

const MODULE_2_NAV: NavItem[] = [
  {
    href: '/events',
    labelKey: 'events',
    icon: CalendarDays,
    permission: PERMISSIONS.EVENTS_READ,
  },
  {
    href: '/my-events',
    labelKey: 'myEvents',
    icon: ClipboardList,
    permission: PERMISSIONS.REGISTRATIONS_CREATE,
  },
];

const MODULE_3_NAV: NavItem[] = [
  {
    href: '/training-points',
    label: 'Điểm rèn luyện',
    icon: Award,
    permission: PERMISSIONS.TRAINING_POINTS_READ,
  },
  {
    href: '/complaints',
    label: 'Khiếu nại',
    icon: MessageSquareWarning,
    permission: PERMISSIONS.COMPLAINTS_CREATE,
  },
  {
    href: '/point-weights',
    label: 'Trọng số điểm',
    icon: SlidersHorizontal,
    permission: PERMISSIONS.POINT_RULES_MANAGE,
  },
];

const MODULE_4_NAV: NavItem[] = [
  {
    href: '/notifications',
    labelKey: 'notifications',
    icon: Bell,
    permission: PERMISSIONS.NOTIFICATIONS_READ,
  },
  {
    href: '/reports',
    labelKey: 'reports',
    icon: FileSpreadsheet,
    permission: PERMISSIONS.REPORTS_EXPORT,
  },
  {
    href: '/backups',
    labelKey: 'backups',
    icon: DatabaseBackup,
    permission: PERMISSIONS.SYSTEM_BACKUP_RESTORE,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tCommon = useTranslations('common');
  const tNav = useTranslations('nav');
  const tAuth = useTranslations('auth');
  const { user, hasPermission, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleModule1Nav = MODULE_1_NAV.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );
  const visibleModule2Nav = MODULE_2_NAV.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );
  const visibleModule3Nav = MODULE_3_NAV.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );
  const visibleModule4Nav = MODULE_4_NAV.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );

  const currentNavItem = [
    ...MODULE_1_NAV,
    ...MODULE_2_NAV,
    ...MODULE_3_NAV,
    ...MODULE_4_NAV,
  ].find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  const headerTitle = currentNavItem
    ? currentNavItem.label ?? tNav(currentNavItem.labelKey!)
    : tCommon('appName');

  async function handleLogout() {
    toast.success(tAuth('logoutSuccess'));
    await logout();
  }

  const navContent = (
    <div className="flex h-full flex-col gap-3 py-4">
      <div className="px-4">
        <Link
          href="/dashboard"
          prefetch={false}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <GraduationCap className="size-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-tight">
              {tCommon('appShortName')}
            </span>
            <span className="text-[11px] font-normal text-muted-foreground">
              {tCommon('appName')}
            </span>
          </div>
        </Link>
      </div>

      <Separator />

      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-1">
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {tNav('module1Section')}
          </p>
          {visibleModule1Nav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span>{item.label ?? tNav(item.labelKey!)}</span>
              </Link>
            );
          })}
        </div>

        {visibleModule2Nav.length > 0 && (
          <div className="space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tNav('module2Section')}
            </p>
            {visibleModule2Nav.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label ?? tNav(item.labelKey!)}</span>
                </Link>
              );
            })}
          </div>
        )}

        {visibleModule3Nav.length > 0 && (
          <div className="space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              MODULE 3 — ĐIỂM RÈN LUYỆN
            </p>
            {visibleModule3Nav.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label ?? tNav(item.labelKey!)}</span>
                </Link>
              );
            })}
          </div>
        )}

        {visibleModule4Nav.length > 0 && (
          <div className="space-y-1">
            <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tNav('module4Section')}
            </p>
            {visibleModule4Nav.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label ?? tNav(item.labelKey!)}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <Separator />

      <div className="px-3">
        <Link
          href="/profile"
          prefetch={false}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-xl border bg-card p-2.5 transition-colors hover:bg-muted/60"
        >
          <Avatar className="size-8 shrink-0">
            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
              {getInitials(user.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-tight">
              {user.fullName}
            </p>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span className="truncate text-xs text-muted-foreground">
                {user.role.name}
              </span>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b bg-card/90 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="cursor-pointer lg:hidden"
                    aria-label="Open menu"
                  />
                }
              >
                <Menu className="size-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-64 bg-sidebar p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>{tCommon('appShortName')}</SheetTitle>
                </SheetHeader>
                {navContent}
              </SheetContent>
            </Sheet>
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              {headerTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasPermission(PERMISSIONS.NOTIFICATIONS_READ) && <NotificationBell />}
            <ThemeSwitcher />
            <LocaleSwitcher />

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="ghost" className="cursor-pointer gap-2 px-2" />
                }
              >
                <Avatar className="size-7">
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {getInitials(user.fullName)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-36 truncate text-sm font-medium md:inline">
                  {user.fullName}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="truncate text-sm font-medium">{user.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/profile" />}>
                  <UserCog className="size-4" />
                  <span>{tNav('profile')}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={handleLogout}
                >
                  <LogOut className="size-4" />
                  <span>{tNav('logout')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}