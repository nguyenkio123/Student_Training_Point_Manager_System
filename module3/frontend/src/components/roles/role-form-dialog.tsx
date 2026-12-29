'use client';

import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { createRoleSchema, updateRoleSchema } from '@/lib/validations/role.schema';
import type { BaseRole, RoleDTO } from '@/types/auth';

interface RoleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRole: RoleDTO | null;
  onSaved: (role: RoleDTO) => void;
}

type FormValues = {
  code: string;
  name: string;
  description: string;
  baseRole: BaseRole;
};

export function RoleFormDialog({
  open,
  onOpenChange,
  editingRole,
  onSaved,
}: RoleFormDialogProps) {
  const t = useTranslations();
  const isEditing = Boolean(editingRole);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      code: '',
      name: '',
      description: '',
      baseRole: 'manager',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingRole) {
      reset({
        code: editingRole.code,
        name: editingRole.name,
        description: editingRole.description ?? '',
        baseRole: editingRole.baseRole,
      });
    } else {
      reset({
        code: '',
        name: '',
        description: '',
        baseRole: 'manager',
      });
    }
  }, [open, editingRole, reset]);

  async function onSubmit(values: FormValues) {
    if (isEditing && editingRole) {
      const parsed = updateRoleSchema.safeParse({
        name: values.name,
        description: values.description,
        baseRole: editingRole.isSystem ? undefined : values.baseRole,
      });

      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof FormValues | undefined;
          if (field) setError(field, { message: issue.message });
        }
        return;
      }

      try {
        const { data } = await apiFetch<RoleDTO>(`/api/roles/${editingRole.id}`, {
          method: 'PATCH',
          body: JSON.stringify(parsed.data),
        });
        toast.success(t('roles.updateSuccess'));
        onOpenChange(false);
        onSaved(data);
      } catch (err) {
        toast.error(t(resolveErrorKey(err)));
      }
      return;
    }

    const parsed = createRoleSchema.safeParse({
      code: values.code.trim().toUpperCase(),
      name: values.name,
      description: values.description,
      baseRole: values.baseRole,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FormValues | undefined;
        if (field) setError(field, { message: issue.message });
      }
      return;
    }

    try {
      const { data } = await apiFetch<RoleDTO>('/api/roles', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      toast.success(t('roles.createSuccess'));
      onOpenChange(false);
      onSaved(data);
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t('roles.editRole') : t('roles.createRole')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="role-code">{t('roles.roleCode')} *</Label>
            <Input
              id="role-code"
              disabled={isEditing}
              placeholder={t('roles.roleCodePlaceholder')}
              aria-invalid={Boolean(errors.code)}
              {...register('code')}
            />
            {errors.code?.message && (
              <p className="text-xs text-destructive">{t(errors.code.message)}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-name">{t('roles.roleName')} *</Label>
            <Input
              id="role-name"
              placeholder={t('roles.roleNamePlaceholder')}
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />
            {errors.name?.message && (
              <p className="text-xs text-destructive">{t(errors.name.message)}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t('roles.baseRole')}</Label>
            <Controller
              name="baseRole"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  disabled={Boolean(editingRole?.isSystem)}
                  onValueChange={(val: string | null) => {
                    if (val === 'student' || val === 'manager' || val === 'admin') {
                      field.onChange(val);
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{t(`baseRoles.${field.value}`)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manager">{t('baseRoles.manager')}</SelectItem>
                    <SelectItem value="student">{t('baseRoles.student')}</SelectItem>
                    <SelectItem value="admin">{t('baseRoles.admin')}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            <p className="text-[11px] text-muted-foreground">
              {t('roles.baseRoleHint')}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="role-desc">{t('roles.description')}</Label>
            <Input id="role-desc" {...register('description')} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              <span>{isEditing ? t('common.save') : t('common.create')}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
