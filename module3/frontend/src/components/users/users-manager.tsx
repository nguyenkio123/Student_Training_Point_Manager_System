'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Unlock,
  Users as UsersIcon,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PermissionGate } from '@/components/auth/permission-gate';
import { useAuth } from '@/components/providers/auth-provider';
import { ResetPasswordDialog } from '@/components/users/reset-password-dialog';
import { UserFormDialog } from '@/components/users/user-form-dialog';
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
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import type { RoleDTO, UserDTO } from '@/types/auth';

interface UsersManagerProps {
  initialUsers: UserDTO[];
  initialMeta: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  initialRoles: RoleDTO[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getRoleBadgeVariant(role: UserDTO['role']) {
  if (!role.isSystem) return 'warning' as const;
  if (role.baseRole === 'admin') return 'default' as const;
  if (role.baseRole === 'manager') return 'info' as const;
  return 'secondary' as const;
}

export function UsersManager({
  initialUsers,
  initialMeta,
  initialRoles,
}: UsersManagerProps) {
  const t = useTranslations();
  const { user: currentUser, hasPermission } = useAuth();

  const [users, setUsers] = useState<UserDTO[]>(initialUsers);
  const [meta, setMeta] = useState(initialMeta);
  const [roles] = useState<RoleDTO[]>(initialRoles);
  const [loading, setLoading] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserDTO | null>(null);
  const [resetTarget, setResetTarget] = useState<UserDTO | null>(null);
  const [statusTarget, setStatusTarget] = useState<UserDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserDTO | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (roleFilter !== 'all') params.set('roleId', roleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      params.set('page', String(page));
      params.set('pageSize', String(initialMeta.pageSize));

      const res = await apiFetch<UserDTO[]>(`/api/users?${params.toString()}`);
      setUsers(res.data);
      if (res.meta) {
        setMeta({
          total: Number(res.meta.total ?? 0),
          page: Number(res.meta.page ?? 1),
          pageSize: Number(res.meta.pageSize ?? 10),
          totalPages: Number(res.meta.totalPages ?? 1),
        });
      }
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter, page, initialMeta.pageSize, t]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  function handleResetFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  }

  async function handleConfirmStatusToggle() {
    if (!statusTarget) return;
    try {
      await apiFetch<UserDTO>(`/api/users/${statusTarget.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !statusTarget.isActive }),
      });
      toast.success(t('users.statusUpdated'));
      setStatusTarget(null);
      fetchUsers();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await apiFetch<{ success: boolean }>(`/api/users/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      toast.success(t('users.deleteSuccess'));
      setDeleteTarget(null);
      fetchUsers();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  const hasActiveFilters =
    Boolean(searchInput.trim()) || roleFilter !== 'all' || statusFilter !== 'all';

  const selectedRoleLabel =
    roleFilter === 'all'
      ? t('users.filterRole')
      : roles.find((r) => r.id === roleFilter)?.name ?? t('users.filterRole');

  const selectedStatusLabel =
    statusFilter === 'all'
      ? t('users.filterStatus')
      : statusFilter === 'active'
        ? t('common.active')
        : t('common.locked');

  const canModifyRow =
    hasPermission(PERMISSIONS.USERS_UPDATE) ||
    hasPermission(PERMISSIONS.USERS_TOGGLE_STATUS) ||
    hasPermission(PERMISSIONS.USERS_RESET_PASSWORD) ||
    hasPermission(PERMISSIONS.USERS_DELETE);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('users.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('users.subtitle')}</p>
        </div>

        <PermissionGate permission={PERMISSIONS.USERS_CREATE}>
          <Button
            className="cursor-pointer"
            onClick={() => {
              setEditingUser(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>{t('users.createUser')}</span>
          </Button>
        </PermissionGate>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('users.searchPlaceholder')}
                className="h-9 pr-9 pl-9"
              />
              {searchInput && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer"
                  onClick={() => setSearchInput('')}
                  aria-label={t('common.clearSearch')}
                >
                  <X className="size-3.5 text-muted-foreground" />
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={roleFilter}
                onValueChange={(val: string | null) => {
                  if (val !== null) {
                    setRoleFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="h-9 w-44 cursor-pointer">
                  <SelectValue>{selectedRoleLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('users.filterRole')}</SelectItem>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={statusFilter}
                onValueChange={(val: string | null) => {
                  if (val === 'all' || val === 'active' || val === 'locked') {
                    setStatusFilter(val);
                    setPage(1);
                  }
                }}
              >
                <SelectTrigger className="h-9 w-40 cursor-pointer">
                  <SelectValue>{selectedStatusLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('users.filterStatus')}</SelectItem>
                  <SelectItem value="active">{t('common.active')}</SelectItem>
                  <SelectItem value="locked">{t('common.locked')}</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  <span>{t('common.resetFilters')}</span>
                </Button>
              )}

              <Badge variant="outline" className="ml-auto tabular-nums">
                {t('common.resultsCount', { count: meta.total })}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>{t('users.userCol')}</TableHead>
                  <TableHead>{t('users.studentCodeCol')}</TableHead>
                  <TableHead className="hidden md:table-cell">{t('users.unitCol')}</TableHead>
                  <TableHead>{t('users.roleCol')}</TableHead>
                  <TableHead>{t('users.statusCol')}</TableHead>
                  {canModifyRow && (
                    <TableHead className="text-right">{t('common.actions')}</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell colSpan={canModifyRow ? 6 : 5}>
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canModifyRow ? 6 : 5}
                      className="h-40 text-center"
                    >
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <UsersIcon className="size-7 opacity-40" />
                        <p className="text-sm">
                          {hasActiveFilters
                            ? t('common.noFilterResults')
                            : t('common.noData')}
                        </p>
                        {hasActiveFilters && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleResetFilters}
                            className="mt-1 cursor-pointer"
                          >
                            <RotateCcw className="size-3.5" />
                            <span>{t('common.resetFilters')}</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((row) => {
                    const isSelf = row.id === currentUser.id;
                    return (
                      <TableRow key={row.id} className="transition-colors hover:bg-muted/35">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="size-8 shrink-0">
                              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                                {getInitials(row.fullName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-foreground">
                                {row.fullName}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {row.email}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {row.studentCode ? (
                            <span className="inline-flex rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-medium text-foreground">
                              {row.studentCode}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs">
                          <div className="font-medium text-foreground/90">
                            {row.faculty || '—'}
                          </div>
                          {row.className && (
                            <div className="text-muted-foreground">{row.className}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={getRoleBadgeVariant(row.role)}>
                            {row.role.name}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.isActive ? 'success' : 'destructive'}>
                            <span
                              className={
                                row.isActive
                                  ? 'size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400'
                                  : 'size-1.5 rounded-full bg-red-600 dark:bg-red-400'
                              }
                            />
                            <span>
                              {row.isActive ? t('common.active') : t('common.locked')}
                            </span>
                          </Badge>
                        </TableCell>
                        {canModifyRow && (
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="cursor-pointer"
                                    aria-label={t('common.actions')}
                                  />
                                }
                              >
                                <MoreHorizontal className="size-4" />
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                {hasPermission(PERMISSIONS.USERS_UPDATE) && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setEditingUser(row);
                                      setFormOpen(true);
                                    }}
                                  >
                                    <Pencil className="size-4" />
                                    <span>{t('common.edit')}</span>
                                  </DropdownMenuItem>
                                )}

                                {hasPermission(PERMISSIONS.USERS_RESET_PASSWORD) && (
                                  <DropdownMenuItem onClick={() => setResetTarget(row)}>
                                    <KeyRound className="size-4" />
                                    <span>{t('users.resetPassword')}</span>
                                  </DropdownMenuItem>
                                )}

                                {hasPermission(PERMISSIONS.USERS_TOGGLE_STATUS) && (
                                  <DropdownMenuItem
                                    disabled={isSelf}
                                    onClick={() => setStatusTarget(row)}
                                  >
                                    {row.isActive ? (
                                      <>
                                        <Lock className="size-4" />
                                        <span>{t('users.lockAccount')}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Unlock className="size-4" />
                                        <span>{t('users.unlockAccount')}</span>
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                )}

                                {hasPermission(PERMISSIONS.USERS_DELETE) && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      variant="destructive"
                                      disabled={isSelf}
                                      onClick={() => setDeleteTarget(row)}
                                    >
                                      <Trash2 className="size-4" />
                                      <span>{t('common.delete')}</span>
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
            <p className="text-xs text-muted-foreground tabular-nums">
              {t('common.pageOf', {
                page: meta.page,
                totalPages: meta.totalPages,
                total: meta.total,
              })}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="cursor-pointer"
                disabled={meta.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                <span>{t('common.previous')}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="cursor-pointer"
                disabled={meta.page >= meta.totalPages || loading}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                <span>{t('common.next')}</span>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingUser={editingUser}
        roles={roles}
        onSuccess={fetchUsers}
      />

      <ResetPasswordDialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
        user={resetTarget}
      />

      <AlertDialog
        open={Boolean(statusTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {statusTarget?.isActive
                ? t('users.lockAccount')
                : t('users.unlockAccount')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {statusTarget &&
                (statusTarget.isActive
                  ? t('users.lockConfirm', { name: statusTarget.fullName })
                  : t('users.unlockConfirm', { name: statusTarget.fullName }))}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmStatusToggle}>
              {t('common.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('users.deleteUser')}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget &&
                t('users.deleteConfirm', {
                  name: deleteTarget.fullName,
                  email: deleteTarget.email,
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
