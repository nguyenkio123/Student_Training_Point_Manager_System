import type {
  CalculateTrainingPointsInput,
  CreateComplaintInput,
  CreatePointWeightInput,
  ResolveComplaintInput,
  UpdatePointWeightInput,
} from '@/lib/validations/module3.schema';
import type {
  ApiListResponse,
  ComplaintItem,
  PointWeightItem,
  PointWeightMeta,
  TrainingPointSummaryItem,
  TrainingPointsMeta,
} from '@/types/module3';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
    throw new Error(err.message || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

function toQuery(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  });
  const q = sp.toString();
  return q ? `?${q}` : '';
}

export const complaintsApi = {
  create: (input: CreateComplaintInput) =>
    request<{ data: ComplaintItem }>('/complaints', { method: 'POST', body: JSON.stringify(input) }),
  listMine: (query?: { status?: string; search?: string; page?: number; pageSize?: number }) =>
    request<ApiListResponse<ComplaintItem>>(`/complaints/me${toQuery(query ?? {})}`),
  listAll: (query?: { status?: string; search?: string; page?: number; pageSize?: number }) =>
    request<ApiListResponse<ComplaintItem>>(`/complaints${toQuery(query ?? {})}`),
  getById: (id: string) => request<{ data: ComplaintItem }>(`/complaints/${id}`),
  resolve: (id: string, input: ResolveComplaintInput) =>
    request<{ data: ComplaintItem }>(`/complaints/${id}/resolve`, { method: 'PATCH', body: JSON.stringify(input) }),
};

export const pointWeightsApi = {
  getMeta: () => request<{ data: PointWeightMeta }>('/point-weights/meta'),
  list: (query?: { categoryId?: string; participationTypeId?: string }) =>
    request<{ data: PointWeightItem[] }>(`/point-weights${toQuery(query ?? {})}`),
  create: (input: CreatePointWeightInput) =>
    request<{ data: PointWeightItem }>('/point-weights', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: UpdatePointWeightInput) =>
    request<{ data: PointWeightItem }>(`/point-weights/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  remove: (id: string) =>
    request<{ data: { success: boolean } }>(`/point-weights/${id}`, { method: 'DELETE' }),
};

export const trainingPointsApi = {
  getMeta: () => request<{ data: TrainingPointsMeta }>('/training-points/meta'),
  getMine: (semester?: string) =>
    request<{ data: unknown }>(`/training-points/me${toQuery({ semester })}`),
  listSummary: (query?: {
    semester?: string;
    search?: string;
    faculty?: string;
    className?: string;
    page?: number;
    pageSize?: number;
  }) =>
    request<ApiListResponse<TrainingPointSummaryItem>>(`/training-points/summary${toQuery(query ?? {})}`),
  calculate: (input: CalculateTrainingPointsInput) =>
    request<{ data: unknown }>('/training-points/calculate', { method: 'POST', body: JSON.stringify(input) }),
  getStudent: (userId: string, semester?: string) =>
    request<{ data: unknown }>(`/training-points/students/${userId}${toQuery({ semester })}`),
};
