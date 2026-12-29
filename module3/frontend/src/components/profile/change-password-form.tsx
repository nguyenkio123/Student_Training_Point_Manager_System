'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Circle, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import {
  updatePasswordSchema,
  type UpdatePasswordInput,
} from '@/lib/validations/profile.schema';

export function ChangePasswordForm() {
  const t = useTranslations();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<UpdatePasswordInput>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordValue = watch('newPassword') ?? '';
  const confirmPasswordValue = watch('confirmPassword') ?? '';

  const coreRules = [
    newPasswordValue.length >= 8,
    /[A-Z]/.test(newPasswordValue),
    /[a-z]/.test(newPasswordValue),
    /\d/.test(newPasswordValue),
  ];
  const strengthScore = newPasswordValue
    ? coreRules.filter(Boolean).length
    : 0;

  const strengthLabel =
    strengthScore <= 1
      ? t('profile.strengthWeak')
      : strengthScore === 2
        ? t('profile.strengthFair')
        : strengthScore === 3
          ? t('profile.strengthGood')
          : t('profile.strengthStrong');

  const strengthColor =
    strengthScore <= 1
      ? 'bg-destructive'
      : strengthScore === 2
        ? 'bg-amber-500'
        : strengthScore === 3
          ? 'bg-blue-500'
          : 'bg-emerald-500';

  const checks = [
    { ok: coreRules[0], label: t('profile.ruleMinLength') },
    { ok: coreRules[1], label: t('profile.ruleUppercase') },
    { ok: coreRules[2], label: t('profile.ruleLowercase') },
    { ok: coreRules[3], label: t('profile.ruleDigit') },
    {
      ok: Boolean(newPasswordValue) && newPasswordValue === confirmPasswordValue,
      label: t('profile.ruleMatch'),
    },
  ];

  async function onSubmit(values: UpdatePasswordInput) {
    try {
      await apiFetch<{ success: boolean }>('/api/profile/password', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      toast.success(t('profile.passwordUpdated'));
      reset();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('profile.securityTab')}</CardTitle>
        <CardDescription>{t('users.passwordHint')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-lg space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="currentPassword">{t('profile.currentPassword')}</Label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                className="h-10 pr-10"
                aria-invalid={Boolean(errors.currentPassword)}
                {...register('currentPassword')}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={t('auth.showPassword')}
              >
                {showCurrent ? (
                  <EyeOff className="size-4 text-muted-foreground" />
                ) : (
                  <Eye className="size-4 text-muted-foreground" />
                )}
              </Button>
            </div>
            {errors.currentPassword?.message && (
              <p className="text-xs text-destructive dark:text-red-400">
                {t(errors.currentPassword.message)}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="newPassword">{t('profile.newPassword')}</Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                className="h-10 pr-10"
                aria-invalid={Boolean(errors.newPassword)}
                {...register('newPassword')}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer"
                onClick={() => setShowNew((v) => !v)}
                aria-label={t('auth.showPassword')}
              >
                {showNew ? (
                  <EyeOff className="size-4 text-muted-foreground" />
                ) : (
                  <Eye className="size-4 text-muted-foreground" />
                )}
              </Button>
            </div>
            {errors.newPassword?.message && (
              <p className="text-xs text-destructive dark:text-red-400">
                {t(errors.newPassword.message)}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">{t('profile.confirmPassword')}</Label>
            <Input
              id="confirmPassword"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              className="h-10"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword?.message && (
              <p className="text-xs text-destructive dark:text-red-400">
                {t(errors.confirmPassword.message)}
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-xl border bg-muted/35 p-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">
                  {t('profile.passwordStrength')}
                </span>
                {newPasswordValue && (
                  <span className="font-semibold text-foreground">
                    {strengthLabel}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((segment) => (
                  <div
                    key={segment}
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      strengthScore >= segment ? strengthColor : 'bg-border'
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              {checks.map((item) => (
                <div
                  key={item.label}
                  className={cn(
                    'flex items-center gap-2 text-xs',
                    item.ok
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-muted-foreground'
                  )}
                >
                  {item.ok ? (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  ) : (
                    <Circle className="size-3.5 shrink-0" />
                  )}
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>{t('common.saving')}</span>
              </>
            ) : (
              <>
                <KeyRound className="size-4" />
                <span>{t('profile.changePassword')}</span>
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
