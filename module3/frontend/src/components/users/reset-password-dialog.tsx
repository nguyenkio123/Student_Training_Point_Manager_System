'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { adminResetPasswordSchema } from '@/lib/validations/user.schema';
import type { UserDTO } from '@/types/auth';

interface ResetPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserDTO | null;
}

export function ResetPasswordDialog({
  open,
  onOpenChange,
  user,
}: ResetPasswordDialogProps) {
  const t = useTranslations();
  const [autoGenerate, setAutoGenerate] = useState(true);
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setAutoGenerate(true);
      setPassword('');
      setValidationError(null);
      setGeneratedPassword(null);
      setCopied(false);
    }
  }, [open, user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    setValidationError(null);
    const parsed = adminResetPasswordSchema.safeParse({
      autoGenerate,
      ...(autoGenerate ? {} : { password }),
    });

    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'validation.passwordRequired';
      setValidationError(t(msg));
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiFetch<{ userId: string; temporaryPassword: string }>(
        `/api/users/${user.id}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify(parsed.data),
        }
      );
      setGeneratedPassword(data.temporaryPassword);
      toast.success(t('users.resetSuccess'));
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!generatedPassword) return;
    await navigator.clipboard.writeText(generatedPassword);
    setCopied(true);
    toast.success(t('common.copied'));
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-4 text-primary" />
            <span>{t('users.resetPassword')}</span>
          </DialogTitle>
          {user && (
            <DialogDescription>
              {user.fullName} ({user.email})
            </DialogDescription>
          )}
        </DialogHeader>

        {generatedPassword ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t('users.tempPassword')}</Label>
              <div className="flex items-center gap-2">
                <Input value={generatedPassword} readOnly className="font-mono" />
                <Button type="button" variant="outline" size="icon" onClick={handleCopy}>
                  {copied ? (
                    <Check className="size-4 text-emerald-600" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                {t('common.close')}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label htmlFor="auto-gen-pw" className="cursor-pointer">
                {t('users.autoGeneratePassword')}
              </Label>
              <Switch
                id="auto-gen-pw"
                checked={autoGenerate}
                onCheckedChange={(checked: boolean) => {
                  setAutoGenerate(checked);
                  setValidationError(null);
                }}
              />
            </div>

            {!autoGenerate && (
              <div className="space-y-1.5">
                <Label htmlFor="custom-reset-pw">{t('users.customPassword')}</Label>
                <Input
                  id="custom-reset-pw"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  {t('users.passwordHint')}
                </p>
              </div>
            )}

            {validationError && (
              <p className="text-xs text-destructive">{validationError}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="size-4 animate-spin" />}
                <span>{t('common.confirm')}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
