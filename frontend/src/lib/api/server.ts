import { AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { getAuthTokenFromCookies } from '@/lib/auth/cookies';
import type {
  AuthUserDTO,
  DashboardStatsDTO,
  PaginatedResult,
  PermissionDTO,
  RoleDTO,
  UserDTO,
} from '@/types/auth';

const BACKEND_API_URL = process.env.BACKEND_API_URL || 'http://localhost:4000';

async function fetchBackend<T>(
  path: string
): Promise<{ data: T; meta?: Record<string, unknown> } | null> {
  const token = await getAuthTokenFromCookies();
  if (!token) return null;

  try {
    const res = await fetch(`${BACKEND_API_URL}${path}`, {
      headers: {
        Cookie: `${AUTH_COOKIE_NAME}=${token}`,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return null;
    }

    return (await res.json()) as { data: T; meta?: Record<string, unknown> };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUserDTO | null> {
  const result = await fetchBackend<AuthUserDTO>('/api/auth/me');
  return result?.data ?? null;
}

export async function fetchDashboardStats(): Promise<DashboardStatsDTO | null> {
  const result = await fetchBackend<DashboardStatsDTO>('/api/dashboard/stats');
  return result?.data ?? null;
}

export async function fetchUsersServer(params?: {
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<UserDTO>> {
  const query = new URLSearchParams({
    page: String(params?.page ?? 1),
    pageSize: String(params?.pageSize ?? 10),
  });
  const result = await fetchBackend<UserDTO[]>(`/api/users?${query.toString()}`);

  const total = Number(result?.meta?.total ?? 0);
  const page = Number(result?.meta?.page ?? 1);
  const pageSize = Number(result?.meta?.pageSize ?? 10);
  const totalPages = Number(result?.meta?.totalPages ?? 1);

  return {
    items: result?.data ?? [],
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function fetchRolesServer(): Promise<RoleDTO[]> {
  const result = await fetchBackend<RoleDTO[]>('/api/roles');
  return result?.data ?? [];
}

export async function fetchPermissionsServer(): Promise<PermissionDTO[]> {
  const result = await fetchBackend<{
    items: PermissionDTO[];
    groups: Record<string, PermissionDTO[]>;
  }>('/api/permissions');
  return result?.data?.items ?? [];
}
