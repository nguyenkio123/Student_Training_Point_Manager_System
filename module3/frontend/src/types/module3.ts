export type ComplaintStatus = 'open' | 'in_review' | 'resolved' | 'rejected';
export type RegistrationResult = 'pending' | 'successful' | 'unsuccessful';

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiListResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ComplaintItem {
  id: string;
  userId?: string;
  studentCode?: string | null;
  studentName?: string | null;
  registrationId?: string | null;
  title: string;
  description: string;
  status: ComplaintStatus;
  response?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PointWeightMeta {
  categories: Array<{ id: string; name: string }>;
  participationTypes: Array<{ id: string; name: string }>;
}

export interface PointWeightItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  participationTypeId: string;
  participationTypeName?: string;
  points: number;
  description?: string | null;
}

export interface TrainingPointsMeta {
  semesters: string[];
  faculties: string[];
}

export interface TrainingPointSummaryItem {
  userId: string;
  studentCode?: string | null;
  fullName?: string;
  faculty?: string | null;
  className?: string | null;
  semester?: string;
  totalPoints: number;
}
