'use client';

import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function ForbiddenCard() {
  const t = useTranslations('common');

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center space-y-2">
          <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="size-6" />
          </div>
          <CardTitle>{t('forbiddenTitle')}</CardTitle>
          <CardDescription>{t('forbiddenDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            render={<Link href="/dashboard" />}
            nativeButton={false}
            variant="outline"
          >
            {t('backToDashboard')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
