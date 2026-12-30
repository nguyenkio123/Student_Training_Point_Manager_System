import { createHash } from 'node:crypto';

export const BACKUP_APP = 'student-training-point';
export const BACKUP_VERSION = 1;

// Parents before children: restore inserts in this order.
// backup_logs is deliberately excluded so the audit trail survives a restore.
export const BACKUP_TABLES = [
  'system_roles',
  'permissions',
  'role_permissions',
  'users',
  'event_categories',
  'participation_types',
  'events',
  'point_weights',
  'event_registrations',
  'training_points',
  'complaints',
  'notifications',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];
export type BackupData = Record<BackupTable, Array<Record<string, unknown>>>;

export interface BackupFile {
  app: string;
  formatVersion: number;
  createdAt: string;
  createdBy: string;
  checksum: string;
  tables: BackupData;
}

export const checksumOf = (tables: BackupData): string =>
  createHash('sha256').update(JSON.stringify(tables)).digest('hex');

export const countRecords = (tables: BackupData): number =>
  BACKUP_TABLES.reduce((sum, name) => sum + tables[name].length, 0);

export type ParseResult =
  | { ok: true; backup: BackupFile }
  | { ok: false; code: 'INVALID_BACKUP' | 'BACKUP_CHECKSUM_MISMATCH' };

export function parseBackup(text: string): ParseResult {
  const invalid: ParseResult = { ok: false, code: 'INVALID_BACKUP' };
  let file: Partial<BackupFile>;
  try {
    file = JSON.parse(text) as Partial<BackupFile>;
  } catch {
    return invalid;
  }

  if (file?.app !== BACKUP_APP || file.formatVersion !== BACKUP_VERSION || !file.tables) {
    return invalid;
  }

  const tables = file.tables;
  const wellFormed = BACKUP_TABLES.every(
    (name) =>
      Array.isArray(tables[name]) &&
      tables[name].every((row) => typeof row === 'object' && row !== null && !Array.isArray(row))
  );
  if (!wellFormed) return invalid;

  if (file.checksum !== checksumOf(tables)) {
    return { ok: false, code: 'BACKUP_CHECKSUM_MISMATCH' };
  }

  // Never restore into a state where nobody can sign in as an administrator.
  if (!tables.users.some((u) => u.role === 'admin' && u.is_active === true)) return invalid;

  return { ok: true, backup: file as BackupFile };
}
