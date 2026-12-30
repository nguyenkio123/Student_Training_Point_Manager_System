'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';

export const NOTIFICATIONS_CHANGED = 'notifications:changed';

export function NotificationBell() {
  const t = useTranslations('module4');
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ count: number }>('/api/notifications/unread-count', {
        cache: 'no-store',
      });
      setCount(res.data.count);
    } catch {
      // The badge is optional; a failed poll must not interrupt the page.
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 30_000);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [refresh, pathname]);

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="relative cursor-pointer"
      nativeButton={false}
      render={<Link href="/notifications" prefetch={false} />}
      aria-label={t('bellLabel', { count })}
    >
      <Bell className="size-4" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Button>
  );
}
