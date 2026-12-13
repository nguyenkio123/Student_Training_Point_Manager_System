'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Lock, RotateCcw, Save, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { ADMIN_CORE_PERMISSIONS } from '@/lib/rbac/permissions';
import { cn } from '@/lib/utils';
import type { PermissionDTO, RoleDTO } from '@/types/auth';

interface PermissionMatrixProps {
  role: RoleDTO | null;
  permissions: PermissionDTO[];
  canAssign: boolean;
  onUpdated: (updatedRole: RoleDTO) => void;
}

const MODULE_ORDER = ['module1', 'module2', 'module3', 'module4'] as const;
const ADMIN_CORE_SET = new Set<string>(ADMIN_CORE_PERMISSIONS);

export function PermissionMatrix({
  role,
  permissions,
  canAssign,
  onUpdated,
}: PermissionMatrixProps) {
  const t = useTranslations();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterText, setFilterText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedIds(role?.permissionIds ?? []);
  }, [role?.id, role?.permissionIds]);

  const normalizedFilter = filterText.trim().toLowerCase();

  const grouped = useMemo(() => {
    const map: Record<string, PermissionDTO[]> = {
      module1: [],
      module2: [],
      module3: [],
      module4: [],
    };
    for (const perm of permissions) {
      if (normalizedFilter) {
        const label = t(`permissions.items.${perm.code.replace(':', '_')}`).toLowerCase();
        const codeMatch = perm.code.toLowerCase().includes(normalizedFilter);
        if (!label.includes(normalizedFilter) && !codeMatch) {
          continue;
        }
      }
      if (map[perm.module]) {
        map[perm.module].push(perm);
      } else {
        map[perm.module] = [perm];
      }
    }
    return map;
  }, [permissions, normalizedFilter, t]);

  const isDirty = useMemo(() => {
    if (!role) return false;
    const orig = new Set(role.permissionIds ?? []);
    if (orig.size !== selectedIds.length) return true;
    return selectedIds.some((id) => !orig.has(id));
  }, [role, selectedIds]);

  if (!role) {
    return (
      <Card>
        <CardContent className="flex h-64 items-center justify-center text-sm text-muted-foreground">
          {t('roles.selectRolePrompt')}
        </CardContent>
      </Card>
    );
  }

  const isAdminRole = role.code === 'ADMIN';
  const selectedSet = new Set(selectedIds);
  const totalVisible = MODULE_ORDER.reduce(
    (sum, key) => sum + (grouped[key]?.length ?? 0),
    0
  );

  function isLockedPermission(perm: PermissionDTO): boolean {
    return isAdminRole && ADMIN_CORE_SET.has(perm.code);
  }

  function togglePermission(perm: PermissionDTO, checked: boolean) {
    if (!canAssign || isLockedPermission(perm)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(perm.id);
      } else {
        next.delete(perm.id);
      }
      return Array.from(next);
    });
  }

  function toggleModuleAll(modulePerms: PermissionDTO[], checked: boolean) {
    if (!canAssign) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const perm of modulePerms) {
        if (isLockedPermission(perm)) continue;
        if (checked) {
          next.add(perm.id);
        } else {
          next.delete(perm.id);
        }
      }
      return Array.from(next);
    });
  }

  async function handleSave() {
    if (!role || !canAssign) return;
    setSaving(true);
    try {
      const { data } = await apiFetch<RoleDTO>(`/api/roles/${role.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissionIds: selectedIds }),
      });
      toast.success(t('roles.permissionsSaved'));
      onUpdated(data);
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{t('roles.permissionMatrix')}</CardTitle>
              <Badge variant="secondary">{role.name}</Badge>
              {isDirty && (
                <Badge variant="warning">{t('roles.unsavedChanges')}</Badge>
              )}
            </div>
            <CardDescription>
              {isAdminRole
                ? t('roles.adminCoreLocked')
                : role.description || role.code}
            </CardDescription>
          </div>

          {canAssign && (
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="cursor-pointer"
                disabled={!isDirty || saving}
                onClick={() => setSelectedIds(role.permissionIds ?? [])}
              >
                <RotateCcw className="size-3.5" />
                <span>{t('common.reset')}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                className="cursor-pointer"
                disabled={!isDirty || saving}
                onClick={handleSave}
              >
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                <span>{t('roles.savePermissions')}</span>
              </Button>
            </div>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={t('roles.filterPermissions')}
            className="h-9 pr-9 pl-9"
          />
          {filterText && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer"
              onClick={() => setFilterText('')}
              aria-label={t('common.clearSearch')}
            >
              <X className="size-3.5 text-muted-foreground" />
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {totalVisible === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {t('roles.noMatchingPermissions')}
          </div>
        ) : (
          MODULE_ORDER.map((moduleKey) => {
            const modulePerms = grouped[moduleKey] ?? [];
            if (modulePerms.length === 0) return null;

            const checkedCount = modulePerms.filter((p) => selectedSet.has(p.id)).length;
            const allChecked = checkedCount === modulePerms.length;
            const someChecked = checkedCount > 0 && !allChecked;

            return (
              <div key={moduleKey} className="overflow-hidden rounded-xl border">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/45 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">
                      {t(`permissions.${moduleKey}`)}
                    </span>
                    <Badge variant="outline" className="tabular-nums text-[11px]">
                      {t('roles.moduleCoverage', {
                        checked: checkedCount,
                        total: modulePerms.length,
                      })}
                    </Badge>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground">
                    <Checkbox
                      checked={allChecked}
                      indeterminate={someChecked}
                      disabled={!canAssign}
                      onCheckedChange={(checked: boolean) =>
                        toggleModuleAll(modulePerms, checked)
                      }
                    />
                    <span>{t('roles.selectAllModule')}</span>
                  </label>
                </div>

                <div className="grid gap-2.5 p-3 sm:grid-cols-2">
                  {modulePerms.map((perm) => {
                    const locked = isLockedPermission(perm);
                    const checked = selectedSet.has(perm.id);
                    const translationKey = `permissions.items.${perm.code.replace(':', '_')}`;

                    return (
                      <label
                        key={perm.id}
                        className={cn(
                          'flex items-start gap-2.5 rounded-lg border p-2.5 transition-colors',
                          canAssign && !locked ? 'cursor-pointer' : 'cursor-default',
                          checked
                            ? 'border-primary/35 bg-primary/[0.04] dark:bg-primary/10'
                            : 'bg-card hover:bg-muted/35'
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={!canAssign || locked}
                          onCheckedChange={(val: boolean) => togglePermission(perm, val)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium leading-tight">
                              {t(translationKey)}
                            </span>
                            {locked && (
                              <Lock className="size-3 shrink-0 text-amber-600 dark:text-amber-400" />
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {perm.code}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
