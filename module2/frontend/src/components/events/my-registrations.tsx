'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardList } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ResultBadge } from '@/components/events/event-badges';
import { useEventDateTime, useEventLabels } from '@/components/events/event-format';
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
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import type { RegistrationDTO } from '@/types/event';

export function MyRegistrations({ registrations }: { registrations: RegistrationDTO[] }) {
  const t = useTranslations();
  const router = useRouter();
  const formatDateTime = useEventDateTime();
  const { categoryName, typeName } = useEventLabels();
  const [cancelTarget, setCancelTarget] = useState<RegistrationDTO | null>(null);

  const totalPoints = registrations.reduce((sum, r) => sum + (r.points ?? 0), 0);

  async function handleCancel() {
    if (!cancelTarget) return;
    try {
      await apiFetch<{ success: boolean }>(`/api/registrations/${cancelTarget.id}`, {
        method: 'DELETE',
      });
      toast.success(t('events.cancelSuccess'));
      router.refresh();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setCancelTarget(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('events.myTitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('events.mySubtitle')}</p>
        </div>
        <Badge variant="success" className="tabular-nums">
          {t('events.totalPoints', { points: totalPoints })}
        </Badge>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>{t('events.eventCol')}</TableHead>
                  <TableHead className="hidden md:table-cell">{t('events.categoryCol')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('events.timeCol')}</TableHead>
                  <TableHead className="hidden md:table-cell">{t('events.typeCol')}</TableHead>
                  <TableHead>{t('events.resultCol')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('events.pointsCol')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {registrations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-40 text-center">
                      <div className="flex flex-col items-center gap-3 text-muted-foreground">
                        <ClipboardList className="size-7 opacity-40" />
                        <p className="text-sm">{t('events.myEmpty')}</p>
                        <Button render={<Link href="/events" />} nativeButton={false} variant="outline" size="sm">
                          {t('events.browseEvents')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  registrations.map((r) => {
                    const canCancel =
                      r.result === 'pending' && new Date(r.event.startTime) > new Date();
                    return (
                      <TableRow key={r.id}>
                        <TableCell>
                          <Link href={`/events/${r.event.id}`} className="font-medium hover:underline">
                            {r.event.title}
                          </Link>
                          <div className="text-xs text-muted-foreground">{r.event.semester}</div>
                        </TableCell>
                        <TableCell className="hidden text-sm md:table-cell">{categoryName(r.event.categoryCode, r.event.categoryName)}</TableCell>
                        <TableCell className="hidden text-xs sm:table-cell">{formatDateTime(r.event.startTime)}</TableCell>
                        <TableCell className="hidden text-sm md:table-cell">{typeName(r.participationType.code, r.participationType.name)}</TableCell>
                        <TableCell>
                          <ResultBadge result={r.result} />
                        </TableCell>
                        <TableCell className="hidden tabular-nums sm:table-cell">{r.points ?? '—'}</TableCell>
                        <TableCell className="text-right">
                          {canCancel && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="cursor-pointer"
                              onClick={() => setCancelTarget(r)}
                            >
                              {t('events.cancelRegistration')}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('events.cancelRegistration')}</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget && t('events.cancelConfirm', { title: cancelTarget.event.title })}
            </AlertDialogDescription>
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
