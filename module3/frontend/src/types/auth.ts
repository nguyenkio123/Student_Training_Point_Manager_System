export type UserStatus = 'active' | 'locked';

export type BaseRole = 'student' | 'manager' | 'admin';

export interface PermissionDTO {
  id: string;
  code: string;
  name: string;
  module: string;
  description: string | null;
}

export interface RoleSummaryDTO {
  id: string;
  code: string;
  name: string;
  baseRole: BaseRole;
  isSystem: boolean;
}

export interface RoleDTO extends RoleSummaryDTO {
  description: string | null;
  userCount: number;
  permissionCount: number;
  permissionIds?: string[];
  permissions?: PermissionDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface UserDTO {
  id: string;
  email: string;
  studentCode: string | null;
  fullName: string;
  faculty: string | null;
  className: string | null;
  isActive: boolean;
  status: UserStatus;
  baseRole: BaseRole;
  role: RoleSummaryDTO;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUserDTO extends UserDTO {
  permissions: string[];
}

export interface DashboardStatsDTO {
  totalUsers: number;
  activeUsers: number;
  lockedUsers: number;
  totalRoles: number;
  customRoles: number;
  usersByBaseRole: {
    admin: number;
    manager: number;
    student: number;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
