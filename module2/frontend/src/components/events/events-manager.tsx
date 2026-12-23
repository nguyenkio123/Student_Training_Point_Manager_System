'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PermissionGate } from '@/components/auth/permission-gate';
import { ResultBadge, TimeStatusBadge } from '@/components/events/event-badges';
import { EventFormDialog } from '@/components/events/event-form-dialog';
import { useEventDateTime, useEventLabels } from '@/components/events/event-format';
import { useAuth } from '@/components/providers/auth-provider';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import type { EventDTO, EventMetaDTO, EventTimeStatus } from '@/types/event';

type TimeFilter = 'all' | EventTimeStatus;

interface EventsManagerProps {
  initialEvents: EventDTO[];
  initialMeta: { total: number; page: number; pageSize: number; totalPages: number };
  eventMeta: EventMetaDTO;
}

export function EventsManager({ initialEvents, initialMeta, eventMeta }: EventsManagerProps) {
  const t = useTranslations();
  const formatDateTime = useEventDateTime();
  const { categoryName } = useEventLabels();
  const { user, hasPermission } = useAuth();

  const [events, setEvents] = useState<EventDTO[]>(initialEvents);
  const [meta, setMeta] = useState(initialMeta);
  const [loading, setLoading] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventDTO | null>(null);

  const isFirstFetchRef = useRef(true);
  const isFirstSearchRef = useRef(true);

  useEffect(() => {
    if (isFirstSearchRef.current) {
      isFirstSearchRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (categoryFilter !== 'all') params.set('categoryId', categoryFilter);
      if (timeFilter !== 'all') params.set('timeStatus', timeFilter);
      params.set('page', String(page));
      params.set('pageSize', String(initialMeta.pageSize));

      const res = await apiFetch<EventDTO[]>(`/api/events?${params.toString()}`);
      setEvents(res.data);
      if (res.meta) {
        setMeta({
          total: Number(res.meta.total ?? 0),
          page: Number(res.meta.page ?? 1),
          pageSize: Number(res.meta.pageSize ?? 10),
          totalPages: Number(res.meta.totalPages ?? 1),
        });
      }
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, timeFilter, page, initialMeta.pageSize, t]);

  useEffect(() => {
    if (isFirstFetchRef.current) {
      isFirstFetchRef.current = false;
      return;
    }
    fetchEvents();
  }, [fetchEvents]);

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setCategoryFilter('all');
    setTimeFilter('all');
    setPage(1);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch<{ success: boolean }>(`/api/events/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(t('events.deleteSuccess'));
      setDeleteTarget(null);
      fetchEvents();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
      setDeleteTarget(null);
    }
  }

  const canManageRow = (row: EventDTO) =>
    hasPermission(PERMISSIONS.EVENTS_MANAGE) &&
    (user.baseRole === 'admin' || row.manager.id === user.id);

  const hasActiveFilters =
    Boolean(searchInput.trim()) || categoryFilter !== 'all' || timeFilter !== 'all';

  const activeCategory = eventMeta.categories.find((c) => c.id === categoryFilter);
  const categoryLabel = activeCategory
    ? categoryName(activeCategory.code, activeCategory.name)
    : t('events.filterCategory');

  const timeLabel = timeFilter === 'all' ? t('events.filterTime') : t(`events.timeStatus.${timeFilter}`);

  const colSpan = 7;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('events.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('events.subtitle')}</p>
        </div>

        <PermissionGate permission={PERMISSIONS.EVENTS_MANAGE}>
          <Button
            className="cursor-pointer"
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>{t('events.createEvent')}</span>
          </Button>
        </PermissionGate>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('events.searchPlaceholder')}
                className="h-9 pr-9 pl-9"
              />
              {searchInput && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer"
                  onClick={() => setSearchInput('')}
                  aria-label={t('common.clearSearch')}
                >
                  <X className="size-3.5 text-muted-foreground" />
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={categoryFilter}
                onValueChange={(val: string | null) => {
                  if (val !== null) {
                    setCategoryFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="h-9 w-48 cursor-pointer">
                  <SelectValue>{categoryLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('events.filterCategory')}</SelectItem>
                  {eventMeta.categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {categoryName(c.code, c.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={timeFilter}
                onValueChange={(val: string | null) => {
                  if (val === 'all' || val === 'upcoming' || val === 'ongoing' || val === 'ended') {
                    setTimeFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="h-9 w-44 cursor-pointer">
                  <SelectValue>{timeLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('events.filterTime')}</SelectItem>
                  <SelectItem value="upcoming">{t('events.timeStatus.upcoming')}</SelectItem>
                  <SelectItem value="ongoing">{t('events.timeStatus.ongoing')}</SelectItem>
                  <SelectItem value="ended">{t('events.timeStatus.ended')}</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  <span>{t('common.resetFilters')}</span>
                </Button>
              )}

              <Badge variant="outline" className="ml-auto tabular-nums">
                {t('common.resultsCount', { count: meta.total })}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>{t('events.eventCol')}</TableHead>
                  <TableHead className="hidden md:table-cell">{t('events.categoryCol')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('events.timeCol')}</TableHead>
                  <TableHead className="hidden md:table-cell">{t('events.slotsCol')}</TableHead>
                  <TableHead>{t('events.statusCol')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('events.registrationCol')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell colSpan={colSpan}>
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : events.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={colSpan} className="h-40 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <CalendarDays className="size-7 opacity-40" />
                        <p className="text-sm">
                          {hasActiveFilters ? t('events.noFilterResults') : t('common.noData')}
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  events.map((row) => (
                    <TableRow key={row.id} className="transition-colors hover:bg-muted/35">
                      <TableCell>
                        <Link
                          href={`/events/${row.id}`}
                          className="font-medium text-foreground hover:underline"
                        >
                          {row.title}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {row.location || '—'} · {row.semester}
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-sm md:table-cell">
                        {categoryName(row.category.code, row.category.name)}
                      </TableCell>
                      <TableCell className="hidden text-xs sm:table-cell">
                        <div>{formatDateTime(row.startTime)}</div>
                        <div className="text-muted-foreground">→ {formatDateTime(row.endTime)}</div>
                      </TableCell>
                      <TableCell className="hidden text-sm tabular-nums md:table-cell">
                        {row.maxParticipants === null
                          ? `${row.registeredCount} / ${t('events.unlimited')}`
                          : `${row.registeredCount} / ${row.maxParticipants}`}
                      </TableCell>
                      <TableCell>
                        <TimeStatusBadge status={row.timeStatus} />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {row.myRegistration ? (
                          <ResultBadge result={row.myRegistration.result} />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            render={<Link href={`/events/${row.id}`} />}
                            nativeButton={false}
                            variant="ghost"
                            size="sm"
                          >
                            {t('events.view')}
                          </Button>
                          {canManageRow(row) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="cursor-pointer"
                                    aria-label={t('common.actions')}
                                  />
                                }
                              >
                                <MoreHorizontal className="size-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setEditingEvent(row);
                                    setFormOpen(true);
                                  }}
                                >
                                  <Pencil className="size-4" />
                                  <span>{t('common.edit')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeleteTarget(row)}
                                >
                                  <Trash2 className="size-4" />
                                  <span>{t('common.delete')}</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
            <p className="text-xs text-muted-foreground tabular-nums">
              {t('common.pageOf', {
                page: meta.page,
                totalPages: meta.totalPages,
                total: meta.total,
              })}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="cursor-pointer"
                disabled={meta.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                <span>{t('common.previous')}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="cursor-pointer"
                disabled={meta.page >= meta.totalPages || loading}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                <span>{t('common.next')}</span>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <EventFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingEvent={editingEvent}
        categories={eventMeta.categories}
        onSuccess={fetchEvents}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('events.deleteEvent')}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && t('events.deleteConfirm', { title: deleteTarget.title })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete}>
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
