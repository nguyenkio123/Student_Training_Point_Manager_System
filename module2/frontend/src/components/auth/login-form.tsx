'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { loginSchema, type LoginInput } from '@/lib/validations/auth.schema';
import type { AuthUserDTO } from '@/types/auth';

const DEMO_ACCOUNTS = [
  { role: 'ADMIN', email: 'admin@system.edu.vn', pass: 'Admin@123' },
  { role: 'MANAGER', email: 'manager@system.edu.vn', pass: 'Manager@123' },
  { role: 'STUDENT', email: 'student@system.edu.vn', pass: 'Student@123' },
] as const;

const SHOW_DEMO_ACCOUNTS =
  process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS !== 'false';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const currentIdentifier = watch('identifier');

  function resolveMessage(keyOrText?: string): string | null {
    if (!keyOrText) return null;
    if (keyOrText.startsWith('validation.') || keyOrText.startsWith('errors.')) {
      return t(keyOrText);
    }
    return keyOrText;
  }

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      await apiFetch<AuthUserDTO>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });

      toast.success(t('auth.loginSuccess'));

      const rawCallback = searchParams.get('callbackUrl');
      const safeCallback =
        rawCallback && rawCallback.startsWith('/') && !rawCallback.startsWith('//')
          ? rawCallback
          : '/dashboard';

      router.push(safeCallback);
      router.refresh();
    } catch (err) {
      setServerError(t(resolveErrorKey(err)));
    }
  }

  function handleQuickFill(email: string, pass: string) {
    setValue('identifier', email, { shouldValidate: true });
    setValue('password', pass, { shouldValidate: true });
    setServerError(null);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="identifier">{t('auth.identifier')}</Label>
          <Input
            id="identifier"
            type="text"
            autoComplete="username"
            placeholder={t('auth.identifierPlaceholder')}
            className="h-10"
            aria-invalid={Boolean(errors.identifier)}
            {...register('identifier')}
          />
          {errors.identifier?.message && (
            <p className="text-xs text-destructive dark:text-red-400">
              {resolveMessage(errors.identifier.message)}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">{t('auth.password')}</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder={t('auth.passwordPlaceholder')}
              className="h-10 pr-10"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? t('auth.hidePassword') : t('auth.showPassword')
              }
            >
              {showPassword ? (
                <EyeOff className="size-4 text-muted-foreground" />
              ) : (
                <Eye className="size-4 text-muted-foreground" />
              )}
            </Button>
          </div>
          {errors.password?.message && (
            <p className="text-xs text-destructive dark:text-red-400">
              {resolveMessage(errors.password.message)}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="h-10 w-full cursor-pointer font-medium"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>{t('auth.signingIn')}</span>
            </>
          ) : (
            <>
              <LogIn className="size-4" />
              <span>{t('auth.signIn')}</span>
            </>
          )}
        </Button>
      </form>

      {SHOW_DEMO_ACCOUNTS && (
        <div className="rounded-xl border bg-muted/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t('auth.demoAccounts')}
            </p>
            <Badge variant="outline" className="text-[11px]">
              {t('auth.useAccount')}
            </Badge>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const active = currentIdentifier.toLowerCase() === acc.email;
              return (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => handleQuickFill(acc.email, acc.pass)}
                  className={
                    active
                      ? 'cursor-pointer rounded-lg border border-primary bg-primary/10 px-2.5 py-2 text-left transition-colors'
                      : 'cursor-pointer rounded-lg border bg-card px-2.5 py-2 text-left transition-colors hover:border-primary/40 hover:bg-muted/60'
                  }
                >
                  <p className="text-xs font-semibold text-foreground">{acc.role}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {acc.email.split('@')[0]}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
