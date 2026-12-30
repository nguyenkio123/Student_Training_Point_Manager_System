'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { toast } from 'sonner';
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
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiFetch, ClientApiError, resolveErrorKey } from '@/lib/api/client';
import { downloadFile } from '@/lib/api/download';
import type { BackupLogItem } from '@/types/module4';

export function BackupsPanel() {
  const t = useTranslations();
  const format = useFormatter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [logs, setLogs] = useState<BackupLogItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<BackupLogItem[]>('/api/backups', { cache: 'no-store' });
      setLogs(res.data);
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleBackup() {
    setBusy(true);
    try {
      await downloadFile('/api/backups', { method: 'POST' });
      toast.success(t('module4.backupSuccess'));
      await load();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore() {
    if (!file) return;
    setOpen(false);
    setBusy(true);
    try {
      const body = new FormData();
      body.set('confirm', confirmText);
      body.set('file', file);
      // No Content-Type header: the browser adds the multipart boundary itself.
      const res = await fetch('/api/backups/restore', { method: 'POST', body });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new ClientApiError(
          res.status,
          json?.error ?? { code: 'INTERNAL_SERVER_ERROR', message: 'Restore failed' }
        );
      }
      toast.success(t('module4.restoreSuccess', { count: json.data.recordCount }));
      // Accounts and permissions may have changed, so reload everything.
      setTimeout(() => window.location.reload(), 1500);
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
      setBusy(false);
    } finally {
      setConfirmText('');
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('module4.backupsTitle')}</h1>
        <p className="text-sm text-muted-foreground">{t('module4.backupsSubtitle')}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="flex h-full flex-col gap-4">
            <div className="flex-1">
              <h2 className="font-semibold">{t('module4.createBackup')}</h2>
              <p className="text-sm text-muted-foreground">{t('module4.createBackupDesc')}</p>
            </div>
            <Button className="cursor-pointer" disabled={busy} onClick={handleBackup}>
              <Download className="size-4" />
              {t('module4.downloadBackup')}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex h-full flex-col gap-4">
            <div className="flex-1 space-y-3">
              <div>
                <h2 className="font-semibold">{t('module4.restore')}</h2>
                <p className="text-sm text-destructive">{t('module4.restoreWarning')}</p>
              </div>
              <Input
                ref={inputRef}
                type="file"
                accept="application/json,.json"
                aria-label={t('module4.chooseFile')}
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <Button variant="destructive" className="cursor-pointer" disabled={!file || busy} onClick={() => setOpen(true)}>
              <Upload className="size-4" />
              {t('module4.restore')}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">{t('module4.history')}</h2>
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('module4.time')}</TableHead>
                  <TableHead>{t('module4.action')}</TableHead>
                  <TableHead>{t('module4.actor')}</TableHead>
                  <TableHead>{t('module4.records')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-20 text-center text-muted-foreground">
                      {t('common.noData')}
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs">
                        {format.dateTime(new Date(log.createdAt), {
                          dateStyle: 'short',
                          timeStyle: 'short',
                          timeZone: 'Asia/Ho_Chi_Minh',
                        })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{t(`module4.action_${log.action}`)}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{log.actorEmail}</TableCell>
                      <TableCell className="tabular-nums">{log.recordCount}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setConfirmText('');
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('module4.restore')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('module4.restoreConfirm', { file: file?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="RESTORE"
            aria-label="RESTORE"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={confirmText !== 'RESTORE'} onClick={handleRestore}>
              {t('common.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
