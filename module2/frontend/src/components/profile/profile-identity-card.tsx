'use client';

import { useTranslations } from 'next-intl';
import { useAuth } from '@/components/providers/auth-provider';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileIdentityCard() {
  const t = useTranslations();
  const { user } = useAuth();

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar className="size-14 shrink-0">
            <AvatarFallback className="bg-primary/12 text-base font-semibold text-primary">
              {getInitials(user.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-1">
            <h2 className="truncate text-lg font-semibold leading-tight">
              {user.fullName}
            </h2>
            <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {user.studentCode && (
                <Badge variant="outline" className="font-mono text-xs">
                  {user.studentCode}
                </Badge>
              )}
              <Badge variant="secondary">{user.role.name}</Badge>
              <Badge variant={user.isActive ? 'success' : 'destructive'}>
                <span
                  className={
                    user.isActive
                      ? 'size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400'
                      : 'size-1.5 rounded-full bg-red-600 dark:bg-red-400'
                  }
                />
                <span>
                  {user.isActive ? t('common.active') : t('common.locked')}
                </span>
              </Badge>
            </div>
          </div>
        </div>

        <div className="shrink-0 text-left sm:text-right">
          <p className="text-xs text-muted-foreground">{t('profile.baseRole')}</p>
          <p className="text-sm font-medium">{t(`baseRoles.${user.baseRole}`)}</p>
        </div>
      </CardContent>
    </Card>
  );
}
