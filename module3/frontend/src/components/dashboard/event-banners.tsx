import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { EventDTO } from '@/types/event';

const BANNER_GRADIENTS = [
  'from-blue-600 via-indigo-600 to-violet-700',
  'from-emerald-600 via-teal-600 to-cyan-700',
  'from-amber-500 via-orange-600 to-rose-600',
  'from-fuchsia-600 via-purple-600 to-indigo-700',
  'from-sky-600 via-blue-600 to-indigo-700',
  'from-rose-500 via-pink-600 to-purple-700',
];

function getGradient(categoryCode: string, fallbackIdx: number): string {
  let hash = 0;
  for (let i = 0; i < categoryCode.length; i++) {
    hash = (hash * 31 + categoryCode.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash || fallbackIdx) % BANNER_GRADIENTS.length;
  return BANNER_GRADIENTS[idx];
}

function formatDateRange(startIso: string, locale: string): string {
  const date = new Date(startIso);
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const STATUS_LABELS: Record<string, { vi: string; en: string }> = {
  upcoming: { vi: 'Sắp diễn ra', en: 'Upcoming' },
  ongoing: { vi: 'Đang diễn ra', en: 'Ongoing' },
  ended: { vi: 'Đã kết thúc', en: 'Ended' },
};

export function EventBanners({
  events,
  locale,
}: {
  events: EventDTO[];
  locale: string;
}) {
  const isVi = locale === 'vi';

  if (events.length === 0) {
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {isVi ? 'Sự kiện mới nhất' : 'Latest Events'}
          </h2>
          <Button
            render={<Link href="/events" prefetch={false} />}
            nativeButton={false}
            variant="ghost"
            size="sm"
            className="cursor-pointer"
          >
            <span>{isVi ? 'Xem tất cả' : 'View all'}</span>
            <ArrowRight className="size-4" />
          </Button>
        </div>

        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <CalendarDays className="size-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            {isVi
              ? 'Hiện chưa có sự kiện nào.'
              : 'No events available yet.'}
          </p>
        </div>
      </section>
    );
  }

  const [featured, ...rest] = events;
  const featuredGradient = getGradient(featured.category.code, 0);
  const featuredStatus =
    STATUS_LABELS[featured.timeStatus]?.[isVi ? 'vi' : 'en'] ??
    featured.timeStatus;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <h2 className="text-base font-semibold">
            {isVi ? 'Sự kiện mới nhất' : 'Latest Events'}
          </h2>
        </div>
        <Button
          render={<Link href="/events" prefetch={false} />}
          nativeButton={false}
          variant="ghost"
          size="sm"
          className="cursor-pointer"
        >
          <span>{isVi ? 'Xem tất cả' : 'View all'}</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* Featured Hero Banner */}
      <Link
        href={`/events/${featured.id}`}
        prefetch={false}
        className={`group relative block overflow-hidden rounded-2xl bg-gradient-to-br ${featuredGradient} p-6 text-white shadow-md transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-8`}
      >
        <div className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 size-48 rounded-full bg-black/15 blur-2xl" />

        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-white/25 bg-white/20 text-white backdrop-blur-sm hover:bg-white/25">
                {featured.category.name}
              </Badge>
              <Badge className="border-white/20 bg-black/25 text-white backdrop-blur-sm hover:bg-black/30">
                {featuredStatus}
              </Badge>
            </div>

            <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {featured.title}
            </h3>

            {featured.description && (
              <p className="line-clamp-2 text-sm text-white/85 sm:text-base">
                {featured.description}
              </p>
            )}

            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs text-white/90 sm:text-sm">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4 shrink-0" />
                {formatDateRange(featured.startTime, locale)}
              </span>
              {featured.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4 shrink-0" />
                  {featured.location}
                </span>
              )}
              <span className="flex items-center gap-1.5 tabular-nums">
                <Users className="size-4 shrink-0" />
                {featured.maxParticipants === null
                  ? `${featured.registeredCount} / ∞`
                  : `${featured.registeredCount} / ${featured.maxParticipants}`}
              </span>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-white/20 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition-colors group-hover:bg-white/30 md:self-end">
            <span>{isVi ? 'Xem chi tiết' : 'View details'}</span>
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>

      {/* Secondary Banners Grid */}
      {rest.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((ev, index) => {
            const gradient = getGradient(ev.category.code, index + 1);
            const statusText =
              STATUS_LABELS[ev.timeStatus]?.[isVi ? 'vi' : 'en'] ??
              ev.timeStatus;
            return (
              <Link
                key={ev.id}
                href={`/events/${ev.id}`}
                prefetch={false}
                className={`group relative flex min-h-48 flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br ${gradient} p-5 text-white shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md`}
              >
                <div className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-white/10 blur-xl" />

                <div className="relative z-10 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge className="border-white/25 bg-white/20 text-[11px] text-white backdrop-blur-sm hover:bg-white/25">
                      {ev.category.name}
                    </Badge>
                    <Badge className="border-white/20 bg-black/25 text-[11px] text-white backdrop-blur-sm hover:bg-black/30">
                      {statusText}
                    </Badge>
                  </div>

                  <h3 className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight">
                    {ev.title}
                  </h3>
                </div>

                <div className="relative z-10 mt-4 space-y-1.5 text-xs text-white/90">
                  <div className="flex items-center gap-1.5">
                    <CalendarDays className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {formatDateRange(ev.startTime, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0" />
                      <span className="truncate">{ev.location || '—'}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 tabular-nums">
                      <Users className="size-3.5" />
                      {ev.maxParticipants === null
                        ? `${ev.registeredCount}/∞`
                        : `${ev.registeredCount}/${ev.maxParticipants}`}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
