import { getTranslations } from 'next-intl/server';
import { ChangePasswordForm } from '@/components/profile/change-password-form';
import { ProfileForm } from '@/components/profile/profile-form';
import { ProfileIdentityCard } from '@/components/profile/profile-identity-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default async function ProfilePage() {
  const t = await getTranslations('profile');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>

      <ProfileIdentityCard />

      <Tabs defaultValue="info" className="space-y-4">
        <TabsList>
          <TabsTrigger value="info" className="cursor-pointer">
            {t('personalInfoTab')}
          </TabsTrigger>
          <TabsTrigger value="security" className="cursor-pointer">
            {t('securityTab')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <ProfileForm />
        </TabsContent>

        <TabsContent value="security">
          <ChangePasswordForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
