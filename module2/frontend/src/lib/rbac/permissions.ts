export const PERMISSIONS = {
  // Module 1: User Account & Authorization Management
  USERS_READ: 'users:read',
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_DELETE: 'users:delete',
  USERS_TOGGLE_STATUS: 'users:toggle_status',
  USERS_RESET_PASSWORD: 'users:reset_password',
  ROLES_READ: 'roles:read',
  ROLES_CREATE: 'roles:create',
  ROLES_UPDATE: 'roles:update',
  ROLES_DELETE: 'roles:delete',
  PERMISSIONS_ASSIGN: 'permissions:assign',

  // Module 2: Event Management & Participation
  EVENTS_READ: 'events:read',
  EVENTS_MANAGE: 'events:manage',
  REGISTRATIONS_CREATE: 'registrations:create',
  REGISTRATIONS_MANAGE: 'registrations:manage',

  // Module 3: Point Rules, Training Points & Complaints
  POINT_RULES_MANAGE: 'point_rules:manage',
  TRAINING_POINTS_CALCULATE: 'training_points:calculate',
  TRAINING_POINTS_READ: 'training_points:read',
  COMPLAINTS_CREATE: 'complaints:create',
  COMPLAINTS_MANAGE: 'complaints:manage',

  // Module 4: Notifications, Reporting & Data Management
  NOTIFICATIONS_READ: 'notifications:read',
  REPORTS_EXPORT: 'reports:export',
  SYSTEM_BACKUP_RESTORE: 'system:backup_restore',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface PermissionDefinition {
  code: PermissionCode;
  module: 'module1' | 'module2' | 'module3' | 'module4';
  name: string;
  description: string;
  labelKey: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  // Module 1
  {
    code: PERMISSIONS.USERS_READ,
    module: 'module1',
    name: 'View user accounts',
    description: 'List, search, and inspect user accounts',
    labelKey: 'users_read',
  },
  {
    code: PERMISSIONS.USERS_CREATE,
    module: 'module1',
    name: 'Create user accounts',
    description: 'Provision new student, manager, or admin accounts',
    labelKey: 'users_create',
  },
  {
    code: PERMISSIONS.USERS_UPDATE,
    module: 'module1',
    name: 'Update user accounts',
    description: 'Modify user profile metadata and assigned role',
    labelKey: 'users_update',
  },
  {
    code: PERMISSIONS.USERS_DELETE,
    module: 'module1',
    name: 'Delete user accounts',
    description: 'Remove user accounts from the system',
    labelKey: 'users_delete',
  },
  {
    code: PERMISSIONS.USERS_TOGGLE_STATUS,
    module: 'module1',
    name: 'Lock or unlock accounts',
    description: 'Activate or suspend user login access immediately',
    labelKey: 'users_toggle_status',
  },
  {
    code: PERMISSIONS.USERS_RESET_PASSWORD,
    module: 'module1',
    name: 'Reset user passwords',
    description: 'Set or generate temporary passwords for users',
    labelKey: 'users_reset_password',
  },
  {
    code: PERMISSIONS.ROLES_READ,
    module: 'module1',
    name: 'View roles & permissions',
    description: 'Inspect system roles and permission definitions',
    labelKey: 'roles_read',
  },
  {
    code: PERMISSIONS.ROLES_CREATE,
    module: 'module1',
    name: 'Create roles',
    description: 'Define new custom system roles',
    labelKey: 'roles_create',
  },
  {
    code: PERMISSIONS.ROLES_UPDATE,
    module: 'module1',
    name: 'Update roles',
    description: 'Edit role name, description, and base role mapping',
    labelKey: 'roles_update',
  },
  {
    code: PERMISSIONS.ROLES_DELETE,
    module: 'module1',
    name: 'Delete roles',
    description: 'Delete custom roles that have no assigned users',
    labelKey: 'roles_delete',
  },
  {
    code: PERMISSIONS.PERMISSIONS_ASSIGN,
    module: 'module1',
    name: 'Assign role permissions',
    description: 'Configure the RBAC permission matrix for roles',
    labelKey: 'permissions_assign',
  },

  // Module 2
  {
    code: PERMISSIONS.EVENTS_READ,
    module: 'module2',
    name: 'View events',
    description: 'Browse available student events and schedules',
    labelKey: 'events_read',
  },
  {
    code: PERMISSIONS.EVENTS_MANAGE,
    module: 'module2',
    name: 'Manage events',
    description: 'Create, update, and close events',
    labelKey: 'events_manage',
  },
  {
    code: PERMISSIONS.REGISTRATIONS_CREATE,
    module: 'module2',
    name: 'Register for events',
    description: 'Submit student participation registrations',
    labelKey: 'registrations_create',
  },
  {
    code: PERMISSIONS.REGISTRATIONS_MANAGE,
    module: 'module2',
    name: 'Manage event participation',
    description: 'Confirm successful or unsuccessful event attendance',
    labelKey: 'registrations_manage',
  },

  // Module 3
  {
    code: PERMISSIONS.POINT_RULES_MANAGE,
    module: 'module3',
    name: 'Manage point rules & weights',
    description: 'Configure category point weights by participation role',
    labelKey: 'point_rules_manage',
  },
  {
    code: PERMISSIONS.TRAINING_POINTS_CALCULATE,
    module: 'module3',
    name: 'Calculate training points',
    description: 'Compute and award semester training points',
    labelKey: 'training_points_calculate',
  },
  {
    code: PERMISSIONS.TRAINING_POINTS_READ,
    module: 'module3',
    name: 'View training points',
    description: 'Inspect student semester training point summaries',
    labelKey: 'training_points_read',
  },
  {
    code: PERMISSIONS.COMPLAINTS_CREATE,
    module: 'module3',
    name: 'Submit complaints',
    description: 'File training point appeals and complaints',
    labelKey: 'complaints_create',
  },
  {
    code: PERMISSIONS.COMPLAINTS_MANAGE,
    module: 'module3',
    name: 'Manage student complaints',
    description: 'Review, resolve, or reject student complaints',
    labelKey: 'complaints_manage',
  },

  // Module 4
  {
    code: PERMISSIONS.NOTIFICATIONS_READ,
    module: 'module4',
    name: 'Read point notifications',
    description: 'View training point and event notifications',
    labelKey: 'notifications_read',
  },
  {
    code: PERMISSIONS.REPORTS_EXPORT,
    module: 'module4',
    name: 'Export Excel reports',
    description: 'Export training point and participation spreadsheets',
    labelKey: 'reports_export',
  },
  {
    code: PERMISSIONS.SYSTEM_BACKUP_RESTORE,
    module: 'module4',
    name: 'Backup & restore data',
    description: 'Manage system database backups and restoration',
    labelKey: 'system_backup_restore',
  },
];

export const PERMISSION_GROUPS: Record<
  PermissionDefinition['module'],
  PermissionDefinition[]
> = {
  module1: PERMISSION_CATALOG.filter((p) => p.module === 'module1'),
  module2: PERMISSION_CATALOG.filter((p) => p.module === 'module2'),
  module3: PERMISSION_CATALOG.filter((p) => p.module === 'module3'),
  module4: PERMISSION_CATALOG.filter((p) => p.module === 'module4'),
};

export const PROTECTED_ROLE_CODES = ['ADMIN'] as const;

export const ADMIN_CORE_PERMISSIONS: PermissionCode[] = [
  PERMISSIONS.USERS_READ,
  PERMISSIONS.USERS_UPDATE,
  PERMISSIONS.USERS_TOGGLE_STATUS,
  PERMISSIONS.ROLES_READ,
  PERMISSIONS.ROLES_UPDATE,
  PERMISSIONS.PERMISSIONS_ASSIGN,
];

export const DEFAULT_ROLE_PERMISSIONS: Record<'ADMIN' | 'MANAGER' | 'STUDENT', PermissionCode[]> = {
  ADMIN: PERMISSION_CATALOG.map((p) => p.code),
  MANAGER: [
    PERMISSIONS.USERS_READ,
    PERMISSIONS.EVENTS_READ,
    PERMISSIONS.EVENTS_MANAGE,
    PERMISSIONS.REGISTRATIONS_MANAGE,
    PERMISSIONS.POINT_RULES_MANAGE,
    PERMISSIONS.TRAINING_POINTS_CALCULATE,
    PERMISSIONS.TRAINING_POINTS_READ,
    PERMISSIONS.COMPLAINTS_MANAGE,
    PERMISSIONS.NOTIFICATIONS_READ,
    PERMISSIONS.REPORTS_EXPORT,
  ],
  STUDENT: [
    PERMISSIONS.EVENTS_READ,
    PERMISSIONS.REGISTRATIONS_CREATE,
    PERMISSIONS.TRAINING_POINTS_READ,
    PERMISSIONS.COMPLAINTS_CREATE,
    PERMISSIONS.NOTIFICATIONS_READ,
  ],
};

export function hasRequiredPermissions(
  userPermissions: readonly string[],
  required: string | readonly string[],
  mode: 'all' | 'any' = 'all'
): boolean {
  const requiredList = Array.isArray(required) ? required : [required];
  if (requiredList.length === 0) return true;
  if (userPermissions.length === 0) return false;

  const granted = new Set(userPermissions);
  return mode === 'all'
    ? requiredList.every((code) => granted.has(code))
    : requiredList.some((code) => granted.has(code));
}
