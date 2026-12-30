'use client';

import { useFormatter, useTranslations } from 'next-intl';

const DISPLAY_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function useEventDateTime() {
  const format = useFormatter();
  return (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: DISPLAY_TIME_ZONE,
    });
}

export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function useEventLabels() {
  const t = useTranslations('events');
  return {
    categoryName: (code: string, fallback: string) =>
      t.has(`categoryNames.${code}`) ? t(`categoryNames.${code}`) : fallback,
    typeName: (code: string, fallback: string) =>
      t.has(`participationTypeNames.${code}`) ? t(`participationTypeNames.${code}`) : fallback,
  };
}
