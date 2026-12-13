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
import { Switch } from '@/components/ui/switch';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type UpdateUserInput,
} from '@/lib/validations/user.schema';
import type { RoleDTO, UserDTO } from '@/types/auth';

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingUser: UserDTO | null;
  roles: RoleDTO[];
  onSuccess: () => void;
}

type FormValues = {
  email: string;
  fullName: string;
  studentCode: string;
  faculty: string;
  className: string;
  password: string;
  roleId: string;
  isActive: boolean;
};

export function UserFormDialog({
  open,
  onOpenChange,
  editingUser,
  roles,
  onSuccess,
}: UserFormDialogProps) {
  const t = useTranslations();
  const isEditing = Boolean(editingUser);

  const defaultRoleId =
    editingUser?.role.id ??
    roles.find((r) => r.code === 'STUDENT')?.id ??
    roles[0]?.id ??
    '';

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      email: '',
      fullName: '',
      studentCode: '',
      faculty: '',
      className: '',
      password: '',
      roleId: defaultRoleId,
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingUser) {
      reset({
        email: editingUser.email,
        fullName: editingUser.fullName,
        studentCode: editingUser.studentCode ?? '',
        faculty: editingUser.faculty ?? '',
        className: editingUser.className ?? '',
        password: '',
        roleId: editingUser.role.id,
        isActive: editingUser.isActive,
      });
    } else {
      reset({
        email: '',
        fullName: '',
        studentCode: '',
        faculty: '',
        className: '',
        password: '',
        roleId: roles.find((r) => r.code === 'STUDENT')?.id ?? roles[0]?.id ?? '',
        isActive: true,
      });
    }
  }, [open, editingUser, roles, reset]);

  const selectedRoleId = watch('roleId');
  const selectedRole = roles.find((r) => r.id === selectedRoleId);
  const requiresStudentCode = selectedRole?.baseRole === 'student';

  async function onSubmit(values: FormValues) {
    if (requiresStudentCode && !values.studentCode.trim()) {
      setError('studentCode', {
        type: 'manual',
        message: 'errors.STUDENT_CODE_REQUIRED',
      });
      return;
    }

    if (isEditing && editingUser) {
      const parsed = updateUserSchema.safeParse({
        email: values.email,
        fullName: values.fullName,
        studentCode: values.studentCode,
        faculty: values.faculty,
        className: values.className,
        roleId: values.roleId,
      });

      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof FormValues | undefined;
          if (field) {
            setError(field, { message: issue.message });
          }
        }
        return;
      }

      const payload: UpdateUserInput = parsed.data;
      try {
        await apiFetch<UserDTO>(`/api/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(t('users.updateSuccess'));
        onOpenChange(false);
        onSuccess();
      } catch (err) {
        toast.error(t(resolveErrorKey(err)));
      }
      return;
    }

    const parsed = createUserSchema.safeParse({
      email: values.email,
      fullName: values.fullName,
      studentCode: values.studentCode,
      faculty: values.faculty,
      className: values.className,
      password: values.password,
      roleId: values.roleId,
      isActive: values.isActive,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FormValues | undefined;
        if (field) {
          setError(field, { message: issue.message });
        }
      }
      return;
    }

    const payload: CreateUserInput = parsed.data;
    try {
      await apiFetch<UserDTO>('/api/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success(t('users.createSuccess'));
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t('users.editUser') : t('users.createUser')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="user-email">{t('profile.email')} *</Label>
              <Input
                id="user-email"
                type="email"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
              {errors.email?.message && (
                <p className="text-xs text-destructive">{t(errors.email.message)}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="user-fullName">{t('profile.fullName')} *</Label>
              <Input
                id="user-fullName"
                aria-invalid={Boolean(errors.fullName)}
                {...register('fullName')}
              />
              {errors.fullName?.message && (
                <p className="text-xs text-destructive">{t(errors.fullName.message)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>{t('users.roleCol')} *</Label>
              <Controller
                name="roleId"
                control={control}
                render={({ field }) => {
                  const activeRole = roles.find((r) => r.id === field.value);
                  return (
                    <Select
                      value={field.value}
                      onValueChange={(val: string | null) => {
                        if (val !== null) field.onChange(val);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {activeRole ? activeRole.name : t('users.selectRole')}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {roles.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name} ({r.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  );
                }}
              />
              {errors.roleId?.message && (
                <p className="text-xs text-destructive">{t(errors.roleId.message)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-studentCode">
                {t('profile.studentCode')} {requiresStudentCode ? '*' : ''}
              </Label>
              <Input
                id="user-studentCode"
                aria-invalid={Boolean(errors.studentCode)}
                {...register('studentCode')}
              />
              {errors.studentCode?.message ? (
                <p className="text-xs text-destructive">
                  {t(errors.studentCode.message)}
                </p>
              ) : (
                requiresStudentCode && (
                  <p className="text-[11px] text-muted-foreground">
                    {t('users.studentCodeHint')}
                  </p>
                )
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-faculty">{t('profile.faculty')}</Label>
              <Input id="user-faculty" {...register('faculty')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-className">{t('profile.className')}</Label>
              <Input id="user-className" {...register('className')} />
            </div>

            {!isEditing && (
              <>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="user-password">{t('auth.password')} *</Label>
                  <Input
                    id="user-password"
                    type="password"
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.password)}
                    {...register('password')}
                  />
                  {errors.password?.message ? (
                    <p className="text-xs text-destructive">
                      {t(errors.password.message)}
                    </p>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      {t('users.passwordHint')}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3 sm:col-span-2">
                  <Label htmlFor="user-active" className="cursor-pointer">
                    {t('users.initialActive')}
                  </Label>
                  <Controller
                    name="isActive"
                    control={control}
                    render={({ field }) => (
                      <Switch
                        id="user-active"
                        checked={field.value}
                        onCheckedChange={(checked: boolean) => field.onChange(checked)}
                      />
                    )}
                  />
                </div>
              </>
            )}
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
