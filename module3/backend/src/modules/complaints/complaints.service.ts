import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PERMISSIONS, hasRequiredPermissions } from '@/common/constants/permissions';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO, PaginatedResult } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import type {
  ComplaintQueryInput,
  CreateComplaintInput,
  ResolveComplaintInput,
} from '@/common/validations/module3.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { TrainingPointsService } from '@/modules/training-points/training-points.service';

const complaintInclude = {
  users_complaints_user_idTousers: {
    select: {
      id: true,
      student_code: true,
      full_name: true,
      email: true,
      faculty: true,
      class_name: true,
    },
  },
  users_complaints_resolved_byTousers: {
    select: {
      id: true,
      full_name: true,
      email: true,
    },
  },
  event_registrations: {
    include: {
      participation_types: true,
      training_points: true,
      events: {
        include: { event_categories: true },
      },
    },
  },
} satisfies Prisma.complaintsInclude;

type ComplaintWithRelations = Prisma.complaintsGetPayload<{
  include: typeof complaintInclude;
}>;

@Injectable()
export class ComplaintsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly trainingPointsService: TrainingPointsService
  ) {}

  private formatComplaint(row: ComplaintWithRelations) {
    const student = row.users_complaints_user_idTousers;
    const resolver = row.users_complaints_resolved_byTousers;
    const reg = row.event_registrations;

    return {
      id: row.id.toString(),
      userId: row.user_id.toString(),
      registrationId: row.registration_id ? row.registration_id.toString() : null,
      title: row.title,
      description: row.description,
      status: row.status,
      response: row.response,
      resolvedAt: row.resolved_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      student: {
        id: student.id.toString(),
        studentCode: student.student_code,
        fullName: student.full_name,
        email: student.email,
        faculty: student.faculty,
        className: student.class_name,
      },
      resolvedBy: resolver
        ? {
            id: resolver.id.toString(),
            fullName: resolver.full_name,
            email: resolver.email,
          }
        : null,
      registration: reg
        ? {
            id: reg.id.toString(),
            result: reg.result,
            event: {
              id: reg.events.id.toString(),
              title: reg.events.title,
              semester: reg.events.semester,
              category: {
                id: reg.events.event_categories.id.toString(),
                code: reg.events.event_categories.code,
                name: reg.events.event_categories.name,
              },
            },
            participationType: {
              id: reg.participation_types.id.toString(),
              code: reg.participation_types.code,
              name: reg.participation_types.name,
            },
            awardedPoints: reg.training_points ? Number(reg.training_points.points) : 0,
          }
        : null,
    };
  }

  private buildWhere(
    query: ComplaintQueryInput,
    ownerId?: bigint
  ): Prisma.complaintsWhereInput {
    const where: Prisma.complaintsWhereInput = {};
    if (ownerId !== undefined) {
      where.user_id = ownerId;
    }
    if (query.status !== 'all') {
      where.status = query.status;
    }
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        {
          users_complaints_user_idTousers: {
            full_name: { contains: query.search, mode: 'insensitive' },
          },
        },
        {
          users_complaints_user_idTousers: {
            student_code: { contains: query.search, mode: 'insensitive' },
          },
        },
      ];
    }
    return where;
  }

  async createComplaint(actor: AuthUserDTO, input: CreateComplaintInput) {
    const actorId = parseBigIntId(actor.id, 'userId');
    let registrationId: bigint | null = null;

    if (input.registrationId) {
      registrationId = parseBigIntId(input.registrationId, 'registrationId');
      const registration = await this.prisma.event_registrations.findUnique({
        where: { id: registrationId },
        select: { id: true, user_id: true },
      });
      if (!registration) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'NOT_FOUND',
          'Event registration not found'
        );
      }
      if (registration.user_id !== actorId) {
        throw new AppException(
          HttpStatus.FORBIDDEN,
          'FORBIDDEN',
          'You can only submit complaints for your own event registrations'
        );
      }
    }

    const created = await this.prisma.complaints.create({
      data: {
        user_id: actorId,
        registration_id: registrationId,
        title: input.title,
        description: input.description,
        status: 'open',
      },
      include: complaintInclude,
    });

    return this.formatComplaint(created);
  }

  async listMyComplaints(
    actor: AuthUserDTO,
    query: ComplaintQueryInput
  ): Promise<PaginatedResult<ReturnType<ComplaintsService['formatComplaint']>>> {
    const actorId = parseBigIntId(actor.id, 'userId');
    const where = this.buildWhere(query, actorId);
    const skip = (query.page - 1) * query.pageSize;

    const [total, rows] = await Promise.all([
      this.prisma.complaints.count({ where }),
      this.prisma.complaints.findMany({
        where,
        include: complaintInclude,
        orderBy: { created_at: 'desc' },
        skip,
        take: query.pageSize,
      }),
    ]);

    return {
      items: rows.map((row) => this.formatComplaint(row)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async listComplaints(
    query: ComplaintQueryInput
  ): Promise<PaginatedResult<ReturnType<ComplaintsService['formatComplaint']>>> {
    const where = this.buildWhere(query);
    const skip = (query.page - 1) * query.pageSize;

    const [total, rows] = await Promise.all([
      this.prisma.complaints.count({ where }),
      this.prisma.complaints.findMany({
        where,
        include: complaintInclude,
        orderBy: { created_at: 'desc' },
        skip,
        take: query.pageSize,
      }),
    ]);

    return {
      items: rows.map((row) => this.formatComplaint(row)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getComplaint(actor: AuthUserDTO, idRaw: string) {
    const canManage = hasRequiredPermissions(
      actor.permissions,
      PERMISSIONS.COMPLAINTS_MANAGE
    );
    const canCreate = hasRequiredPermissions(
      actor.permissions,
      PERMISSIONS.COMPLAINTS_CREATE
    );

    if (!canManage && !canCreate) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Insufficient permissions to view this complaint'
      );
    }

    const complaintId = parseBigIntId(idRaw, 'id');
    const row = await this.prisma.complaints.findUnique({
      where: { id: complaintId },
      include: complaintInclude,
    });

    if (!row) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Complaint not found');
    }

    if (!canManage && row.user_id !== parseBigIntId(actor.id, 'userId')) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'You can only view your own complaints'
      );
    }

    return this.formatComplaint(row);
  }

  async resolveComplaint(
    actor: AuthUserDTO,
    idRaw: string,
    input: ResolveComplaintInput
  ) {
    const complaintId = parseBigIntId(idRaw, 'id');
    const actorId = parseBigIntId(actor.id, 'userId');

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.complaints.findUnique({
        where: { id: complaintId },
        include: {
          event_registrations: {
            include: { events: true },
          },
        },
      });

      if (!existing) {
        throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Complaint not found');
      }

      if (input.registrationResult && !existing.registration_id) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'BAD_REQUEST',
          'Cannot update participation result when complaint has no linked registration'
        );
      }

      if (
        input.registrationResult &&
        existing.registration_id &&
        existing.event_registrations
      ) {
        await tx.event_registrations.update({
          where: { id: existing.registration_id },
          data: {
            result: input.registrationResult,
            evaluated_at: input.registrationResult === 'pending' ? null : new Date(),
          },
        });

        await this.trainingPointsService.syncUserSemesterPointsTx(
          tx,
          existing.user_id,
          existing.event_registrations.events.semester
        );
      }

      const isTerminal =
        input.status === 'resolved' || input.status === 'rejected';

      return tx.complaints.update({
        where: { id: complaintId },
        data: {
          status: input.status,
          ...(input.response !== undefined ? { response: input.response } : {}),
          resolved_by: isTerminal ? actorId : null,
          resolved_at: isTerminal ? new Date() : null,
          updated_at: new Date(),
        },
        include: complaintInclude,
      });
    });

    return this.formatComplaint(updated);
  }
}
