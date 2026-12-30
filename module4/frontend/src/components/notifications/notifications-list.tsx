'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { NOTIFICATIONS_CHANGED } from '@/components/notifications/notification-bell';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types/module4';

const KNOWN_TYPES = new Set([
  'points_awarded',
  'points_updated',
  'points_removed',
  'participation_rejected',
  'event_updated',
  'complaint_submitted',
  'complaint_in_review',
  'complaint_resolved',
  'complaint_rejected',
  'complaint_open',
]);

export function NotificationsList() {
  const t = useTranslations();
  const format = useFormatter();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, unread: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<NotificationItem[]>(
        `/api/notifications?filter=${filter}&page=${page}&pageSize=10`,
        { cache: 'no-store' }
      );
      const next = res.meta as typeof meta;
      // Deleting or reading the last item of a page must not leave an empty page.
      if (page > next.totalPages) {
        setPage(next.totalPages);
        return;
      }
      setItems(res.data);
      setMeta(next);
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setLoading(false);
    }
  }, [filter, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mutate(url: string, method: 'PATCH' | 'POST' | 'DELETE') {
    try {
      await apiFetch(url, { method });
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
      await load();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  function message(item: NotificationItem) {
    const key = KNOWN_TYPES.has(item.type) ? item.type : 'generic';
    const data = item.data;
    return t(`module4.types.${key}`, {
      eventTitle: String(data.eventTitle ?? ''),
      semester: String(data.semester ?? ''),
      points: Number(data.points ?? 0),
      oldPoints: Number(data.oldPoints ?? 0),
      title: String(data.title ?? ''),
      studentName: String(data.studentName ?? ''),
      location: String(data.location ?? '—'),
      startTime: data.startTime
        ? format.dateTime(new Date(String(data.startTime)), {
            dateStyle: 'short',
            timeStyle: 'short',
            timeZone: 'Asia/Ho_Chi_Minh',
          })
        : '',
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('module4.notificationsTitle')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('module4.unreadSummary', { count: meta.unread })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'unread'] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? 'default' : 'outline'}
              className="cursor-pointer"
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
            >
              {t(`module4.filter_${value}`)}
            </Button>
          ))}
          <Button
            size="sm"
            variant="outline"
            className="cursor-pointer"
            disabled={meta.unread === 0}
            onClick={() => mutate('/api/notifications/read-all', 'POST')}
          >
            <CheckCheck className="size-4" />
            {t('module4.markAllRead')}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="divide-y">
          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
              <Bell className="size-7 opacity-40" />
              <p className="text-sm">
                {loading ? t('common.loading') : t('module4.noNotifications')}
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex items-start gap-3 py-3">
                <span
                  className={cn(
                    'mt-1.5 size-2 shrink-0 rounded-full',
                    item.isRead ? 'bg-transparent' : 'bg-primary'
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className={cn('break-words text-sm', !item.isRead && 'font-medium')}>
                    {message(item)}
                  </p>
                  {item.data.response ? (
                    <p className="break-words text-sm text-muted-foreground">
                      {String(item.data.response)}
                    </p>
                  ) : null}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      {format.dateTime(new Date(item.createdAt), {
                        dateStyle: 'short',
                        timeStyle: 'short',
                        timeZone: 'Asia/Ho_Chi_Minh',
                      })}
                    </span>
                    {item.link && (
                      <Link
                        href={item.link}
                        prefetch={false}
                        className="font-medium text-primary hover:underline"
                        onClick={() => {
                          if (!item.isRead) {
                            void mutate(`/api/notifications/${item.id}/read`, 'PATCH');
                          }
                        }}
                      >
                        {t('module4.open')}
                      </Link>
                    )}
                    {!item.isRead && (
                      <button
                        type="button"
                        className="cursor-pointer hover:underline"
                        onClick={() => mutate(`/api/notifications/${item.id}/read`, 'PATCH')}
                      >
                        {t('module4.markRead')}
                      </button>
                    )}
                  </div>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="cursor-pointer"
                  aria-label={t('common.delete')}
                  onClick={() => mutate(`/api/notifications/${item.id}`, 'DELETE')}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {t('common.pageOf', { page, totalPages: meta.totalPages, total: meta.total })}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              {t('common.previous')}
            </Button>
            <Button size="sm" variant="outline" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>
              {t('common.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
