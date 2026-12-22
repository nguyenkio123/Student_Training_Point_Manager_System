'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import type { EventTimeStatus, RegistrationResultValue } from '@/types/event';

const TIME_STATUS_VARIANT = {
  upcoming: 'info',
  ongoing: 'warning',
  ended: 'secondary',
} as const;

const RESULT_VARIANT = {
  pending: 'outline',
  successful: 'success',
  unsuccessful: 'destructive',
} as const;

export function TimeStatusBadge({ status }: { status: EventTimeStatus }) {
  const t = useTranslations('events.timeStatus');
  return <Badge variant={TIME_STATUS_VARIANT[status]}>{t(status)}</Badge>;
}

export function ResultBadge({ result }: { result: RegistrationResultValue }) {
  const t = useTranslations('events.result');
  return <Badge variant={RESULT_VARIANT[result]}>{t(result)}</Badge>;
}
