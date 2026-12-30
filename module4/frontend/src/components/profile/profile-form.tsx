'use client';

import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useAuth } from '@/components/providers/auth-provider';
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
import {
  updateProfileSchema,
  type UpdateProfileInput,
} from '@/lib/validations/profile.schema';
import type { AuthUserDTO } from '@/types/auth';

export function ProfileForm() {
  const router = useRouter();
  const t = useTranslations();
  const { user, setUser } = useAuth();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      fullName: user.fullName,
      faculty: user.faculty ?? '',
      className: user.className ?? '',
    },
  });

  async function onSubmit(values: UpdateProfileInput) {
    try {
      const { data } = await apiFetch<AuthUserDTO>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      setUser(data);
      reset({
        fullName: data.fullName,
        faculty: data.faculty ?? '',
        className: data.className ?? '',
      });
      toast.success(t('profile.updateSuccess'));
      router.refresh();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('profile.personalInfoTab')}</CardTitle>
        <CardDescription>{t('profile.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fullName">{t('profile.fullName')}</Label>
            <Input
              id="fullName"
              className="h-10"
              aria-invalid={Boolean(errors.fullName)}
              {...register('fullName')}
            />
            {errors.fullName?.message && (
              <p className="text-xs text-destructive dark:text-red-400">
                {t(errors.fullName.message)}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="faculty">{t('profile.faculty')}</Label>
              <Input
                id="faculty"
                className="h-10"
                aria-invalid={Boolean(errors.faculty)}
                {...register('faculty')}
              />
              {errors.faculty?.message && (
                <p className="text-xs text-destructive dark:text-red-400">
                  {t(errors.faculty.message)}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="className">{t('profile.className')}</Label>
              <Input
                id="className"
                className="h-10"
                aria-invalid={Boolean(errors.className)}
                {...register('className')}
              />
              {errors.className?.message && (
                <p className="text-xs text-destructive dark:text-red-400">
                  {t(errors.className.message)}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={!isDirty || isSubmitting}
              onClick={() => reset()}
              className="cursor-pointer"
            >
              <RotateCcw className="size-4" />
              <span>{t('common.reset')}</span>
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !isDirty}
              className="cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t('common.saving')}</span>
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  <span>{t('common.save')}</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
