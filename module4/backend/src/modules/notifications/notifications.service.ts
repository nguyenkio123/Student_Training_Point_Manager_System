import { HttpStatus, Injectable } from '@nestjs/common';
import type { notifications } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import type { NotificationQueryInput } from '@/common/validations/module4.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private format(row: notifications) {
    return {
      id: row.id.toString(),
      type: row.type,
      data: row.data as Record<string, unknown>,
      link: row.link,
      isRead: row.is_read,
      createdAt: row.created_at,
    };
  }

  async list(actor: AuthUserDTO, query: NotificationQueryInput) {
    const userId = parseBigIntId(actor.id, 'userId');
    const where = {
      user_id: userId,
      ...(query.filter === 'unread' ? { is_read: false } : {}),
    };

    const [total, unread, rows] = await Promise.all([
      this.prisma.notifications.count({ where }),
      this.prisma.notifications.count({ where: { user_id: userId, is_read: false } }),
      this.prisma.notifications.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => this.format(row)),
      meta: {
        total,
        unread,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  }

  async unreadCount(actor: AuthUserDTO) {
    const count = await this.prisma.notifications.count({
      where: { user_id: parseBigIntId(actor.id, 'userId'), is_read: false },
    });
    return { count };
  }

  // Every write is scoped by user_id so one account can never touch another's notifications.
  async markRead(actor: AuthUserDTO, idRaw: string) {
    const result = await this.prisma.notifications.updateMany({
      where: { id: parseBigIntId(idRaw, 'id'), user_id: parseBigIntId(actor.id, 'userId') },
      data: { is_read: true, read_at: new Date() },
    });
    this.assertFound(result.count);
    return { success: true };
  }

  async markAllRead(actor: AuthUserDTO) {
    const result = await this.prisma.notifications.updateMany({
      where: { user_id: parseBigIntId(actor.id, 'userId'), is_read: false },
      data: { is_read: true, read_at: new Date() },
    });
    return { updated: result.count };
  }

  async remove(actor: AuthUserDTO, idRaw: string) {
    const result = await this.prisma.notifications.deleteMany({
      where: { id: parseBigIntId(idRaw, 'id'), user_id: parseBigIntId(actor.id, 'userId') },
    });
    this.assertFound(result.count);
    return { success: true };
  }

  private assertFound(count: number) {
    if (count === 0) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Notification not found');
    }
  }
}
