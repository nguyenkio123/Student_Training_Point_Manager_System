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
import type { EventDTO, EventMetaDTO, RegistrationDTO } from '@/types/event';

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

export async function fetchEventsServer(params?: {
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResult<EventDTO>> {
  const query = new URLSearchParams({
    page: String(params?.page ?? 1),
    pageSize: String(params?.pageSize ?? 10),
  });
  const result = await fetchBackend<EventDTO[]>(`/api/events?${query.toString()}`);

  return {
    items: result?.data ?? [],
    total: Number(result?.meta?.total ?? 0),
    page: Number(result?.meta?.page ?? 1),
    pageSize: Number(result?.meta?.pageSize ?? 10),
    totalPages: Number(result?.meta?.totalPages ?? 1),
  };
}

export async function fetchEventMetaServer(): Promise<EventMetaDTO> {
  const result = await fetchBackend<EventMetaDTO>('/api/events/meta');
  return result?.data ?? { categories: [], participationTypes: [] };
}

export async function fetchEventServer(id: string): Promise<EventDTO | null> {
  const result = await fetchBackend<EventDTO>(`/api/events/${id}`);
  return result?.data ?? null;
}

export async function fetchMyRegistrationsServer(): Promise<RegistrationDTO[]> {
  const result = await fetchBackend<RegistrationDTO[]>('/api/registrations/me');
  return result?.data ?? [];
}

export async function fetchEventRegistrationsServer(eventId: string): Promise<RegistrationDTO[]> {
  const result = await fetchBackend<RegistrationDTO[]>(
    `/api/registrations?eventId=${encodeURIComponent(eventId)}`
  );
  return result?.data ?? [];
}
