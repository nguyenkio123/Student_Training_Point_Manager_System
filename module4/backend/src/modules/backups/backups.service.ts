import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { PrismaService } from '@/modules/prisma/prisma.service';
import {
  BACKUP_APP,
  BACKUP_TABLES,
  BACKUP_VERSION,
  checksumOf,
  countRecords,
  parseBackup,
  type BackupData,
  type BackupFile,
} from './backup-format';

const TX_OPTIONS = { maxWait: 10_000, timeout: 120_000 };

@Injectable()
export class BackupsService {
  private readonly logger = new Logger(BackupsService.name);

  constructor(private readonly prisma: PrismaService) {}

  // A backup holds every account (with password hashes), so it is admin-only
  // regardless of which custom role was granted system:backup_restore.
  private assertAdmin(actor: AuthUserDTO) {
    if (actor.baseRole !== 'admin') {
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Only administrators can manage backups');
    }
  }

  async history(actor: AuthUserDTO) {
    this.assertAdmin(actor);
    const rows = await this.prisma.backup_logs.findMany({ orderBy: { id: 'desc' }, take: 20 });
    return rows.map((row) => ({
      id: row.id.toString(),
      action: row.action,
      actorEmail: row.actor_email,
      recordCount: row.record_count,
      checksum: row.checksum,
      createdAt: row.created_at,
    }));
  }

  async create(actor: AuthUserDTO): Promise<BackupFile> {
    this.assertAdmin(actor);

    // RepeatableRead gives one consistent snapshot across all tables.
    const tables = await this.prisma.$transaction(
      async (tx) => {
        const data = {} as BackupData;
        for (const table of BACKUP_TABLES) {
          // Table names come from the constant list above, never from input.
          const [result] = await tx.$queryRawUnsafe<Array<{ rows: string }>>(
            `SELECT COALESCE(jsonb_agg(to_jsonb(t)), '[]'::jsonb)::text AS rows FROM public.${table} t`
          );
          data[table] = JSON.parse(result.rows) as BackupData[typeof table];
        }
        return data;
      },
      { ...TX_OPTIONS, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }
    );

    const checksum = checksumOf(tables);
    await this.prisma.backup_logs.create({
      data: { action: 'backup', actor_email: actor.email, record_count: countRecords(tables), checksum },
    });

    return {
      app: BACKUP_APP,
      formatVersion: BACKUP_VERSION,
      createdAt: new Date().toISOString(),
      createdBy: actor.email,
      checksum,
      tables,
    };
  }

  async restore(actor: AuthUserDTO, content: string) {
    this.assertAdmin(actor);

    const parsed = parseBackup(content);
    if (!parsed.ok) {
      throw new AppException(HttpStatus.BAD_REQUEST, parsed.code, 'Backup file cannot be restored');
    }
    const { tables, checksum } = parsed.backup;
    const recordCount = countRecords(tables);

    try {
      // All-or-nothing: any failure rolls back the truncate and re-enables the triggers.
      await this.prisma.$transaction(async (tx) => {
        // Triggers must be off, or restoring would recompute points and re-send notifications.
        for (const table of BACKUP_TABLES) {
          await tx.$executeRawUnsafe(`ALTER TABLE public.${table} DISABLE TRIGGER USER`);
        }
        await tx.$executeRawUnsafe(
          `TRUNCATE TABLE ${BACKUP_TABLES.map((t) => `public.${t}`).join(', ')}`
        );

        for (const table of BACKUP_TABLES) {
          await this.insertRows(tx, table, tables[table]);
        }

        for (const table of BACKUP_TABLES) {
          await tx.$executeRawUnsafe(`ALTER TABLE public.${table} ENABLE TRIGGER USER`);
        }

        await tx.backup_logs.create({
          data: { action: 'restore', actor_email: actor.email, record_count: recordCount, checksum },
        });
      }, TX_OPTIONS);
    } catch (err) {
      this.logger.error('Restore failed', err instanceof Error ? err.stack : String(err));
      throw new AppException(
        HttpStatus.CONFLICT,
        'RESTORE_FAILED',
        'Restore failed; no data was changed'
      );
    }

    return { recordCount };
  }

  private async insertRows(
    tx: Prisma.TransactionClient,
    table: (typeof BACKUP_TABLES)[number],
    rows: Array<Record<string, unknown>>
  ) {
    const columns = await tx.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT column_name::text AS name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
      table
    );

    if (rows.length > 0) {
      // Column names are taken from the database catalog, so file keys never reach the SQL text.
      const list = columns
        .filter((c) => Object.prototype.hasOwnProperty.call(rows[0], c.name))
        .map((c) => `"${c.name}"`)
        .join(', ');
      await tx.$executeRawUnsafe(
        `INSERT INTO public.${table} (${list}) OVERRIDING SYSTEM VALUE
         SELECT ${list} FROM jsonb_populate_recordset(NULL::public.${table}, $1::jsonb)`,
        JSON.stringify(rows)
      );
    }

    // Move the id sequence past the restored ids so new records do not collide.
    if (columns.some((c) => c.name === 'id')) {
      await tx.$queryRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('public.${table}', 'id'),
                       COALESCE((SELECT MAX(id) FROM public.${table}), 0) + 1, false)::text`
      );
    }
  }
}
