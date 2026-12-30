import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { restoreSchema, reportQuerySchema } from '@/common/validations/module4.schema';
import {
  BACKUP_APP,
  BACKUP_TABLES,
  checksumOf,
  parseBackup,
  type BackupData,
} from '@/modules/backups/backup-format';
import { BackupsService } from '@/modules/backups/backups.service';
import { ReportsService } from '@/modules/reports/reports.service';
import { buildWorkbook } from '@/modules/reports/workbook';

function backupText(patch: (tables: BackupData) => void = () => {}) {
  const tables = Object.fromEntries(BACKUP_TABLES.map((t) => [t, []])) as unknown as BackupData;
  tables.users = [{ id: 1, role: 'admin', is_active: true }];
  patch(tables);
  return JSON.stringify({ app: BACKUP_APP, formatVersion: 1, checksum: checksumOf(tables), tables });
}

describe('backup file validation', () => {
  it('accepts a well-formed backup', () => {
    expect(parseBackup(backupText()).ok).toBe(true);
  });

  it('rejects garbage and foreign files', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, code: 'INVALID_BACKUP' });
    expect(parseBackup('null')).toEqual({ ok: false, code: 'INVALID_BACKUP' });
    expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, code: 'INVALID_BACKUP' });
  });

  it('detects edited content', () => {
    const edited = backupText().replace('"id":1', '"id":2');
    expect(parseBackup(edited)).toEqual({ ok: false, code: 'BACKUP_CHECKSUM_MISMATCH' });
  });

  it('refuses a backup with no active administrator', () => {
    const text = backupText((t) => {
      t.users = [{ id: 1, role: 'admin', is_active: false }];
    });
    expect(parseBackup(text).ok).toBe(false);
  });

  it('requires an explicit confirmation word', () => {
    expect(restoreSchema.safeParse({ confirm: 'yes' }).success).toBe(false);
  });
});

describe('access rules', () => {
  const actor = (baseRole: AuthUserDTO['baseRole']) => ({ id: '5', baseRole }) as AuthUserDTO;

  it('keeps backups admin-only', async () => {
    const service = new BackupsService({} as never);
    await expect(service.create(actor('manager'))).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.restore(actor('manager'), '')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('blocks students from exporting reports', async () => {
    const service = new ReportsService({} as never);
    await expect(
      service.exportTrainingPoints(actor('student'), reportQuerySchema.parse({}))
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('workbook', () => {
  it('keeps formula-like text as plain text', async () => {
    const buffer = await buildWorkbook([
      { name: 'A', title: 'T', columns: [{ header: 'H', width: 10 }], rows: [['=1+1']] },
    ]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as never);
    const cell = workbook.getWorksheet('A')!.getCell('A3');
    expect(cell.type).toBe(ExcelJS.ValueType.String);
    expect(cell.value).toBe('=1+1');
  });
});
