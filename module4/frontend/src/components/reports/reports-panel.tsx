'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { downloadFile } from '@/lib/api/download';
import type { ReportMeta } from '@/types/module4';

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  const t = useTranslations('common');
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
      {label}
      <select
        className="h-9 w-full rounded-lg border bg-background px-2 text-sm font-normal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t('all')}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ReportsPanel() {
  const t = useTranslations();
  const locale = useLocale();
  const [meta, setMeta] = useState<ReportMeta>({ semesters: [], faculties: [], classNames: [], events: [] });
  const [semester, setSemester] = useState('');
  const [faculty, setFaculty] = useState('');
  const [className, setClassName] = useState('');
  const [eventId, setEventId] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    apiFetch<ReportMeta>('/api/reports/meta')
      .then((res) => setMeta(res.data))
      .catch((err) => toast.error(t(resolveErrorKey(err))));
  }, [t]);

  async function exportReport(kind: 'training-points' | 'participation') {
    const params = new URLSearchParams({ lang: locale === 'en' ? 'en' : 'vi', semester, faculty, className });
    if (kind === 'participation') params.set('eventId', eventId);
    setBusy(kind);
    try {
      await downloadFile(`/api/reports/${kind}?${params.toString()}`);
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setBusy('');
    }
  }

  const toOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }));
  const events = meta.events.filter((e) => !semester || e.semester === semester);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('module4.reportsTitle')}</h1>
        <p className="text-sm text-muted-foreground">{t('module4.reportsSubtitle')}</p>
      </div>

      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Filter
            label={t('module4.semester')}
            value={semester}
            onChange={(v) => {
              setSemester(v);
              setEventId('');
            }}
            options={toOptions(meta.semesters)}
          />
          <Filter label={t('module4.faculty')} value={faculty} onChange={setFaculty} options={toOptions(meta.faculties)} />
          <Filter label={t('module4.className')} value={className} onChange={setClassName} options={toOptions(meta.classNames)} />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="flex h-full flex-col gap-4">
            <div className="flex-1">
              <h2 className="font-semibold">{t('module4.pointsReport')}</h2>
              <p className="text-sm text-muted-foreground">{t('module4.pointsReportDesc')}</p>
            </div>
            <Button className="cursor-pointer" disabled={busy !== ''} onClick={() => exportReport('training-points')}>
              <Download className="size-4" />
              {t('module4.exportExcel')}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex h-full flex-col gap-4">
            <div className="flex-1 space-y-3">
              <div>
                <h2 className="font-semibold">{t('module4.participationReport')}</h2>
                <p className="text-sm text-muted-foreground">{t('module4.participationReportDesc')}</p>
              </div>
              <Filter
                label={t('module4.event')}
                value={eventId}
                onChange={setEventId}
                options={events.map((e) => ({ value: e.id, label: `${e.title} (${e.semester})` }))}
              />
            </div>
            <Button className="cursor-pointer" disabled={busy !== ''} onClick={() => exportReport('participation')}>
              <Download className="size-4" />
              {t('module4.exportExcel')}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
