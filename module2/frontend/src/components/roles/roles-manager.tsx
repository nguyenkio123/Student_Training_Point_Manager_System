'use client';

import { useState } from 'react';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PermissionGate } from '@/components/auth/permission-gate';
import { useAuth } from '@/components/providers/auth-provider';
import { PermissionMatrix } from '@/components/roles/permission-matrix';
import { RoleFormDialog } from '@/components/roles/role-form-dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import { cn } from '@/lib/utils';
import type { BaseRole, PermissionDTO, RoleDTO } from '@/types/auth';

interface RolesManagerProps {
  initialRoles: RoleDTO[];
  permissions: PermissionDTO[];
}

function getBaseRoleDotClass(baseRole: BaseRole): string {
  if (baseRole === 'admin') return 'bg-primary';
  if (baseRole === 'manager') return 'bg-blue-500';
  return 'bg-slate-400';
}

export function RolesManager({ initialRoles, permissions }: RolesManagerProps) {
  const t = useTranslations();
  const { hasPermission, refreshUser } = useAuth();

  const [roles, setRoles] = useState<RoleDTO[]>(initialRoles);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    initialRoles[0]?.id ?? ''
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleDTO | null>(null);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0] ?? null;

  async function reloadRoles(preferId?: string) {
    try {
      const { data } = await apiFetch<RoleDTO[]>('/api/roles');
      setRoles(data);
      if (preferId && data.some((r) => r.id === preferId)) {
        setSelectedRoleId(preferId);
      } else if (!data.some((r) => r.id === selectedRoleId) && data[0]) {
        setSelectedRoleId(data[0].id);
      }
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  async function handleSavedRole(saved: RoleDTO) {
    await reloadRoles(saved.id);
    await refreshUser();
  }

  async function handlePermissionsUpdated(updated: RoleDTO) {
    setRoles((prev) =>
      prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
    );
    await refreshUser();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch<{ success: boolean }>(`/api/roles/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      toast.success(t('roles.deleteSuccess'));
      setDeleteTarget(null);
      await reloadRoles();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('roles.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('roles.subtitle')}</p>
        </div>

        <PermissionGate permission={PERMISSIONS.ROLES_CREATE}>
          <Button
            className="cursor-pointer"
            onClick={() => {
              setEditingRole(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>{t('roles.createRole')}</span>
          </Button>
        </PermissionGate>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-primary" />
                <span>{t('dashboard.totalRoles')}</span>
                <Badge variant="outline" className="ml-auto tabular-nums">
                  {roles.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {roles.map((role) => {
                const isSelected = selectedRole?.id === role.id;
                const canDelete =
                  hasPermission(PERMISSIONS.ROLES_DELETE) &&
                  !role.isSystem &&
                  role.userCount === 0;

                return (
                  <div
                    key={role.id}
                    onClick={() => setSelectedRoleId(role.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedRoleId(role.id);
                      }
                    }}
                    className={cn(
                      'cursor-pointer rounded-xl border p-3.5 transition-colors',
                      isSelected
                        ? 'border-primary bg-primary/[0.04] ring-1 ring-primary dark:bg-primary/10'
                        : 'bg-card hover:bg-muted/40'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'size-2 shrink-0 rounded-full',
                              getBaseRoleDotClass(role.baseRole)
                            )}
                          />
                          <p className="truncate text-sm font-semibold">{role.name}</p>
                        </div>
                        <p className="mt-0.5 pl-4 font-mono text-xs text-muted-foreground">
                          {role.code} · {role.baseRole}
                        </p>
                      </div>
                      <Badge variant={role.isSystem ? 'secondary' : 'warning'}>
                        {role.isSystem ? t('roles.systemRole') : t('roles.customRole')}
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 pl-4">
                      <div className="flex gap-2 text-xs text-muted-foreground tabular-nums">
                        <span>{t('roles.usersCount', { count: role.userCount })}</span>
                        <span>·</span>
                        <span>
                          {t('roles.permissionsCount', {
                            count: role.permissionCount,
                          })}
                        </span>
                      </div>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {hasPermission(PERMISSIONS.ROLES_UPDATE) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            className="cursor-pointer"
                            aria-label={t('roles.editRole')}
                            onClick={() => {
                              setEditingRole(role);
                              setDialogOpen(true);
                            }}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}

                        {hasPermission(PERMISSIONS.ROLES_DELETE) && !role.isSystem && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            className="cursor-pointer"
                            disabled={!canDelete}
                            aria-label={t('roles.deleteRole')}
                            onClick={() => setDeleteTarget(role)}
                          >
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-8">
          <PermissionMatrix
            role={selectedRole}
            permissions={permissions}
            canAssign={hasPermission(PERMISSIONS.PERMISSIONS_ASSIGN)}
            onUpdated={handlePermissionsUpdated}
          />
        </div>
      </div>

      <RoleFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingRole={editingRole}
        onSaved={handleSavedRole}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('roles.deleteRole')}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget &&
                t('roles.deleteConfirm', {
                  name: deleteTarget.name,
                  code: deleteTarget.code,
                })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete}>
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
