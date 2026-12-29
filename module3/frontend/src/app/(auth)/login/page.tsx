import { Suspense } from 'react';
import {
  Award,
  CalendarCheck,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { LoginForm } from '@/components/auth/login-form';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { ThemeSwitcher } from '@/components/layout/theme-switcher';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default async function LoginPage() {
  const t = await getTranslations();

  const modules = [
    { icon: UserCheck, label: t('auth.featureAuth') },
    { icon: ShieldCheck, label: t('auth.featureRbac') },
    { icon: CalendarCheck, label: t('auth.featureEvents') },
    { icon: Award, label: t('auth.featurePoints') },
  ];

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <aside className="hidden flex-col justify-between bg-[#1E3A5F] p-10 text-white lg:col-span-5 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/20">
            <GraduationCap className="size-5 text-amber-300" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight">
              {t('common.appShortName')}
            </p>
            <p className="text-xs text-slate-300">{t('common.appName')}</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="space-y-3">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-white">
              {t('common.appName')}
            </h1>
            <p className="text-sm leading-relaxed text-slate-200">
              {t('auth.portalDescription')}
            </p>
          </div>

          <ul className="space-y-3 border-t border-white/15 pt-5">
            {modules.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className="flex items-center gap-3 text-sm text-slate-100"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-amber-300">
                    <Icon className="size-4" />
                  </span>
                  <span>{item.label}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-slate-300">
          <span>Module 1 · Authentication & RBAC</span>
          <span className="font-mono">v1.0</span>
        </div>
      </aside>

      <main className="flex flex-col justify-between bg-background p-4 sm:p-8 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </div>
            <span className="text-sm font-semibold">{t('common.appShortName')}</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitcher />
            <LocaleSwitcher />
          </div>
        </div>

        <div className="mx-auto my-8 w-full max-w-md">
          <Card className="shadow-sm">
            <CardHeader className="space-y-1 pb-2">
              <CardTitle className="text-2xl font-semibold tracking-tight">
                {t('auth.loginTitle')}
              </CardTitle>
              <CardDescription>{t('auth.loginSubtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <LoginForm />
              </Suspense>
            </CardContent>
          </Card>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          {t('common.appName')}
        </p>
      </main>
    </div>
  );
}
