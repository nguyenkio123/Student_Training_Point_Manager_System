'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CalendarClock, CheckCircle2, MapPin, MoreHorizontal, RotateCcw, Users, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PermissionGate } from '@/components/auth/permission-gate';
import { ResultBadge, TimeStatusBadge } from '@/components/events/event-badges';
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import type {
  EventDTO,
  EventMetaDTO,
  RegistrationDTO,
  RegistrationResultValue,
} from '@/types/event';

interface EventDetailProps {
  event: EventDTO;
  eventMeta: EventMetaDTO;
  registrations: RegistrationDTO[];
  canManageRegistrations: boolean;
}

export function EventDetail({
  event,
  eventMeta,
  registrations,
  canManageRegistrations,
}: EventDetailProps) {
  const t = useTranslations();
  const router = useRouter();
  const formatDateTime = useEventDateTime();
  const { categoryName, typeName } = useEventLabels();
  const { hasPermission } = useAuth();

  const defaultTypeId =
    eventMeta.participationTypes.find((p) => p.code === 'PARTICIPANT')?.id ??
    eventMeta.participationTypes[0]?.id ??
    '';
  const [typeId, setTypeId] = useState(defaultTypeId);
  const [submitting, setSubmitting] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const mine = event.myRegistration;
  const isFull = event.maxParticipants !== null && event.registeredCount >= event.maxParticipants;
  const canRegister = event.timeStatus === 'upcoming' && !isFull;
  const canCancel = mine !== null && mine.result === 'pending' && event.timeStatus === 'upcoming';
  const myType = eventMeta.participationTypes.find((p) => p.id === mine?.participationTypeId);
  const selectedType = eventMeta.participationTypes.find((p) => p.id === typeId);

  async function handleRegister() {
    if (!typeId) return;
    setSubmitting(true);
    try {
      await apiFetch<RegistrationDTO>('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({ eventId: event.id, participationTypeId: typeId }),
      });
      toast.success(t('events.registerSuccess'));
      router.refresh();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    if (!mine) return;
    setSubmitting(true);
    try {
      await apiFetch<{ success: boolean }>(`/api/registrations/${mine.id}`, { method: 'DELETE' });
      toast.success(t('events.cancelSuccess'));
      setCancelOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
      setCancelOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResult(registrationId: string, result: RegistrationResultValue) {
    try {
      await apiFetch<RegistrationDTO>(`/api/registrations/${registrationId}/result`, {
        method: 'PATCH',
        body: JSON.stringify({ result }),
      });
      toast.success(t('events.resultUpdated'));
      router.refresh();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  const slotsText =
    event.maxParticipants === null
      ? `${event.registeredCount} / ${t('events.unlimited')}`
      : `${event.registeredCount} / ${event.maxParticipants}`;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Button
        render={<Link href="/events" />}
        nativeButton={false}
        variant="ghost"
        size="sm"
        className="-ml-2"
      >
        <ArrowLeft className="size-4" />
        <span>{t('events.backToList')}</span>
      </Button>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <TimeStatusBadge status={event.timeStatus} />
            <Badge variant="outline">{categoryName(event.category.code, event.category.name)}</Badge>
            <Badge variant="secondary" className="font-mono">
              {event.semester}
            </Badge>
          </div>
          <CardTitle className="text-2xl">{event.title}</CardTitle>
          {event.description && <CardDescription>{event.description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-xs text-muted-foreground">{t('events.timeCol')}</dt>
                <dd>
                  {formatDateTime(event.startTime)} → {formatDateTime(event.endTime)}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-xs text-muted-foreground">{t('events.formLocation')}</dt>
                <dd>{event.location || '—'}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-xs text-muted-foreground">{t('events.slotsCol')}</dt>
                <dd className="tabular-nums">{slotsText}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <dt className="text-xs text-muted-foreground">{t('events.managerLabel')}</dt>
                <dd>{event.manager.fullName}</dd>
              </div>
            </div>
          </dl>
        </CardContent>
      </Card>

      <PermissionGate permission={PERMISSIONS.REGISTRATIONS_CREATE}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('events.registerTitle')}</CardTitle>
          </CardHeader>
          <CardContent>
            {mine ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1.5 text-sm">
                  <p className="font-medium">{t('events.alreadyRegistered')}</p>
                  <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    <span>
                      {t('events.yourType')}: <strong className="text-foreground">{myType ? typeName(myType.code, myType.name) : '—'}</strong>
                    </span>
                    <ResultBadge result={mine.result} />
                  </div>
                </div>
                {canCancel && (
                  <Button
                    variant="outline"
                    className="cursor-pointer"
                    disabled={submitting}
                    onClick={() => setCancelOpen(true)}
                  >
                    {t('events.cancelRegistration')}
                  </Button>
                )}
              </div>
            ) : canRegister ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="w-full space-y-1.5 sm:max-w-xs">
                  <p className="text-xs text-muted-foreground">{t('events.selectType')}</p>
                  <Select
                    value={typeId}
                    onValueChange={(val: string | null) => {
                      if (val !== null) setTypeId(val);
                    }}
                  >
                    <SelectTrigger className="w-full cursor-pointer">
                      <SelectValue>
                        {selectedType ? typeName(selectedType.code, selectedType.name) : t('events.selectType')}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {eventMeta.participationTypes.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {typeName(p.code, p.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button className="cursor-pointer" disabled={submitting || !typeId} onClick={handleRegister}>
                  {t('events.registerButton')}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {isFull && event.timeStatus === 'upcoming'
                  ? t('events.closedFull')
                  : t('events.closedStarted')}
              </p>
            )}
          </CardContent>
        </Card>
      </PermissionGate>

      {canManageRegistrations && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('events.registrationsTitle')}</CardTitle>
            <CardDescription>
              {event.timeStatus === 'upcoming'
                ? t('events.notStartedHint')
                : t('events.registrationsSubtitle')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>{t('events.studentCol')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('events.typeCol')}</TableHead>
                    <TableHead className="hidden md:table-cell">{t('events.registeredAtCol')}</TableHead>
                    <TableHead>{t('events.resultCol')}</TableHead>
                    <TableHead>{t('events.pointsCol')}</TableHead>
                    <TableHead className="text-right">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrations.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                        {t('events.noRegistrations')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    registrations.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div className="font-medium">{r.user.fullName}</div>
                          <div className="text-xs text-muted-foreground">
                            {r.user.studentCode ?? r.user.email}
                            {r.user.className ? ` · ${r.user.className}` : ''}
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-sm md:table-cell">{typeName(r.participationType.code, r.participationType.name)}</TableCell>
                        <TableCell className="hidden text-xs md:table-cell">
                          {formatDateTime(r.registeredAt)}
                        </TableCell>
                        <TableCell>
                          <ResultBadge result={r.result} />
                        </TableCell>
                        <TableCell className="tabular-nums">{r.points ?? '—'}</TableCell>
                        <TableCell className="text-right">
                          <PermissionGate permission={PERMISSIONS.REGISTRATIONS_MANAGE}>
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="cursor-pointer"
                                    disabled={event.timeStatus === 'upcoming'}
                                    aria-label={t('common.actions')}
                                  />
                                }
                              >
                                <MoreHorizontal className="size-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuItem onClick={() => handleResult(r.id, 'successful')}>
                                  <CheckCircle2 className="size-4" />
                                  <span>{t('events.markSuccessful')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleResult(r.id, 'unsuccessful')}>
                                  <XCircle className="size-4" />
                                  <span>{t('events.markUnsuccessful')}</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleResult(r.id, 'pending')}>
                                  <RotateCcw className="size-4" />
                                  <span>{t('events.markPending')}</span>
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </PermissionGate>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {!canManageRegistrations && hasPermission(PERMISSIONS.REGISTRATIONS_MANAGE) && (
        <p className="text-xs text-muted-foreground">{t('events.notYourEvent')}</p>
      )}

      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('events.cancelRegistration')}</AlertDialogTitle>
            <AlertDialogDescription>{t('events.cancelConfirm', { title: event.title })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleCancel}>
              {t('common.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
