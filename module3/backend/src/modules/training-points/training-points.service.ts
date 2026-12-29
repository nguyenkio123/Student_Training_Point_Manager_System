import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '@/common/errors/app.exception';
import type { AuthUserDTO, PaginatedResult } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import type {
  CalculateTrainingPointsInput,
  MyTrainingPointsQueryInput,
  TrainingPointSummaryQueryInput,
} from '@/common/validations/module3.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';

export interface SyncPointsStats {
  processedRegistrations: number;
  awardedCount: number;
  updatedCount: number;
  removedCount: number;
  unchangedCount: number;
  cappedOutCount: number;
  missingWeightCount: number;
  totalPointsAwarded: number;
}

const toCents = (value: Prisma.Decimal | number | null | undefined): number =>
  value === null || value === undefined ? 0 : Math.round(Number(value) * 100);

const fromCents = (cents: number): number => Math.round(cents) / 100;

@Injectable()
export class TrainingPointsService {
  constructor(private readonly prisma: PrismaService) {}

  async syncUserSemesterPointsTx(
    tx: Prisma.TransactionClient,
    userId: bigint,
    semester: string
  ): Promise<SyncPointsStats> {
    return this.syncSemesterPointsForUsersTx(tx, semester, [userId]);
  }

  async syncSemesterPointsForUsersTx(
    tx: Prisma.TransactionClient,
    semester: string,
    userIds: bigint[]
  ): Promise<SyncPointsStats> {
    if (userIds.length === 0) {
      return {
        processedRegistrations: 0,
        awardedCount: 0,
        updatedCount: 0,
        removedCount: 0,
        unchangedCount: 0,
        cappedOutCount: 0,
        missingWeightCount: 0,
        totalPointsAwarded: 0,
      };
    }

    const [weights, registrations] = await Promise.all([
      tx.point_weights.findMany(),
      tx.event_registrations.findMany({
        where: {
          user_id: { in: userIds },
          events: { semester },
        },
        include: {
          events: {
            include: { event_categories: true },
          },
          training_points: true,
        },
        orderBy: [
          { user_id: 'asc' },
          { evaluated_at: 'asc' },
          { registered_at: 'asc' },
          { id: 'asc' },
        ],
      }),
    ]);

    const weightMap = new Map<string, { id: bigint; cents: number }>();
    for (const weight of weights) {
      weightMap.set(
        `${weight.category_id.toString()}:${weight.participation_type_id.toString()}`,
        {
          id: weight.id,
          cents: toCents(weight.points),
        }
      );
    }

    const usedByUserCategory = new Map<string, number>();
    let awardedCount = 0;
    let updatedCount = 0;
    let removedCount = 0;
    let unchangedCount = 0;
    let cappedOutCount = 0;
    let missingWeightCount = 0;
    let totalPointsCents = 0;

    for (const reg of registrations) {
      const existing = reg.training_points;

      if (reg.result !== 'successful') {
        if (existing) {
          await tx.training_points.delete({ where: { id: existing.id } });
          removedCount += 1;
        }
        continue;
      }

      const category = reg.events.event_categories;
      const weightKey = `${reg.events.category_id.toString()}:${reg.participation_type_id.toString()}`;
      const weight = weightMap.get(weightKey);

      if (!weight) {
        missingWeightCount += 1;
        continue;
      }

      const usageKey = `${reg.user_id.toString()}:${category.id.toString()}`;
      const usedCents = usedByUserCategory.get(usageKey) ?? 0;
      const capCents =
        category.max_points_per_semester !== null
          ? toCents(category.max_points_per_semester)
          : null;

      const awardCents =
        capCents === null
          ? weight.cents
          : Math.max(0, Math.min(weight.cents, capCents - usedCents));

      usedByUserCategory.set(usageKey, usedCents + awardCents);

      if (awardCents <= 0) {
        if (existing) {
          await tx.training_points.delete({ where: { id: existing.id } });
          removedCount += 1;
        }
        cappedOutCount += 1;
        continue;
      }

      totalPointsCents += awardCents;
      const pointsDecimal = new Prisma.Decimal(fromCents(awardCents).toFixed(2));

      if (existing) {
        const isSame =
          toCents(existing.points) === awardCents &&
          existing.point_weight_id === weight.id &&
          existing.semester === reg.events.semester;

        if (isSame) {
          unchangedCount += 1;
        } else {
          await tx.training_points.update({
            where: { id: existing.id },
            data: {
              point_weight_id: weight.id,
              semester: reg.events.semester,
              points: pointsDecimal,
              awarded_at: new Date(),
            },
          });
          updatedCount += 1;
        }
      } else {
        await tx.training_points.create({
          data: {
            registration_id: reg.id,
            user_id: reg.user_id,
            point_weight_id: weight.id,
            semester: reg.events.semester,
            points: pointsDecimal,
            awarded_at: new Date(),
          },
        });
        awardedCount += 1;
      }
    }

    return {
      processedRegistrations: registrations.length,
      awardedCount,
      updatedCount,
      removedCount,
      unchangedCount,
      cappedOutCount,
      missingWeightCount,
      totalPointsAwarded: fromCents(totalPointsCents),
    };
  }

  async calculatePoints(input: CalculateTrainingPointsInput) {
    let eventId: bigint | undefined;

    if (input.eventId) {
      eventId = parseBigIntId(input.eventId, 'eventId');
      const event = await this.prisma.events.findUnique({
        where: { id: eventId },
        select: { id: true, semester: true },
      });
      if (!event) {
        throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Event not found');
      }
      if (event.semester !== input.semester) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'BAD_REQUEST',
          'Selected event does not belong to the specified semester'
        );
      }
    }

    const userIdSet = new Set<string>();
    const regWhere: Prisma.event_registrationsWhereInput = eventId
      ? { event_id: eventId }
      : { events: { semester: input.semester } };

    const [regUsers, pointUsers] = await Promise.all([
      this.prisma.event_registrations.findMany({
        where: regWhere,
        select: { user_id: true },
        distinct: ['user_id'],
      }),
      eventId
        ? Promise.resolve([] as Array<{ user_id: bigint }>)
        : this.prisma.training_points.findMany({
            where: { semester: input.semester },
            select: { user_id: true },
            distinct: ['user_id'],
          }),
    ]);

    for (const row of regUsers) userIdSet.add(row.user_id.toString());
    for (const row of pointUsers) userIdSet.add(row.user_id.toString());

    const targetUserIds = Array.from(userIdSet).map((id) => BigInt(id));

    const stats = await this.prisma.$transaction((tx) =>
      this.syncSemesterPointsForUsersTx(tx, input.semester, targetUserIds)
    );

    return {
      semester: input.semester,
      eventId: input.eventId ?? null,
      affectedStudents: targetUserIds.length,
      ...stats,
    };
  }

  async getMeta() {
    const [eventSemesters, pointSemesters, faculties] = await Promise.all([
      this.prisma.events.findMany({
        select: { semester: true },
        distinct: ['semester'],
        orderBy: { semester: 'desc' },
      }),
      this.prisma.training_points.findMany({
        select: { semester: true },
        distinct: ['semester'],
        orderBy: { semester: 'desc' },
      }),
      this.prisma.users.findMany({
        where: { role: 'student', faculty: { not: null } },
        select: { faculty: true },
        distinct: ['faculty'],
        orderBy: { faculty: 'asc' },
      }),
    ]);

    const semesterSet = new Set<string>();
    for (const row of eventSemesters) semesterSet.add(row.semester);
    for (const row of pointSemesters) semesterSet.add(row.semester);

    return {
      semesters: Array.from(semesterSet).sort((a, b) => b.localeCompare(a)),
      faculties: faculties
        .map((row) => row.faculty)
        .filter((f): f is string => Boolean(f)),
    };
  }

  async getStudentTrainingPoints(userId: bigint, query: MyTrainingPointsQueryInput) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        student_code: true,
        full_name: true,
        email: true,
        faculty: true,
        class_name: true,
      },
    });

    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'Student not found');
    }

    const [availableSemesters, rows] = await Promise.all([
      this.prisma.training_points.findMany({
        where: { user_id: userId },
        select: { semester: true },
        distinct: ['semester'],
        orderBy: { semester: 'desc' },
      }),
      this.prisma.training_points.findMany({
        where: {
          user_id: userId,
          ...(query.semester ? { semester: query.semester } : {}),
        },
        include: {
          point_weights: true,
          event_registrations: {
            include: {
              participation_types: true,
              events: {
                include: { event_categories: true },
              },
            },
          },
        },
        orderBy: [{ semester: 'desc' }, { awarded_at: 'desc' }],
      }),
    ]);

    let totalCents = 0;
    const semesterMap = new Map<string, { cents: number; count: number }>();
    const categoryMap = new Map<
      string,
      {
        categoryId: string;
        code: string;
        name: string;
        maxPointsPerSemester: number | null;
        awardedCents: number;
        rawCents: number;
        eventCount: number;
      }
    >();

    const records = rows.map((row) => {
      const reg = row.event_registrations;
      const event = reg.events;
      const category = event.event_categories;
      const awardedCents = toCents(row.points);
      const rawCents = row.point_weights ? toCents(row.point_weights.points) : awardedCents;

      totalCents += awardedCents;

      const semEntry = semesterMap.get(row.semester) ?? { cents: 0, count: 0 };
      semEntry.cents += awardedCents;
      semEntry.count += 1;
      semesterMap.set(row.semester, semEntry);

      const catKey = category.id.toString();
      const catEntry = categoryMap.get(catKey) ?? {
        categoryId: catKey,
        code: category.code,
        name: category.name,
        maxPointsPerSemester:
          category.max_points_per_semester !== null
            ? Number(category.max_points_per_semester)
            : null,
        awardedCents: 0,
        rawCents: 0,
        eventCount: 0,
      };
      catEntry.awardedCents += awardedCents;
      catEntry.rawCents += rawCents;
      catEntry.eventCount += 1;
      categoryMap.set(catKey, catEntry);

      return {
        id: row.id.toString(),
        registrationId: row.registration_id.toString(),
        semester: row.semester,
        points: fromCents(awardedCents),
        baseWeightPoints: fromCents(rawCents),
        awardedAt: row.awarded_at,
        event: {
          id: event.id.toString(),
          title: event.title,
          location: event.location,
          startTime: event.start_time,
          endTime: event.end_time,
        },
        category: {
          id: catKey,
          code: category.code,
          name: category.name,
          maxPointsPerSemester:
            category.max_points_per_semester !== null
              ? Number(category.max_points_per_semester)
              : null,
        },
        participationType: {
          id: reg.participation_types.id.toString(),
          code: reg.participation_types.code,
          name: reg.participation_types.name,
        },
      };
    });

    return {
      student: {
        id: user.id.toString(),
        studentCode: user.student_code,
        fullName: user.full_name,
        email: user.email,
        faculty: user.faculty,
        className: user.class_name,
      },
      semester: query.semester || 'all',
      semesters: availableSemesters.map((s) => s.semester),
      totalPoints: fromCents(totalCents),
      bySemester: Array.from(semesterMap.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([semester, stats]) => ({
          semester,
          totalPoints: fromCents(stats.cents),
          eventCount: stats.count,
        })),
      byCategory: Array.from(categoryMap.values()).map((c) => ({
        categoryId: c.categoryId,
        code: c.code,
        name: c.name,
        maxPointsPerSemester: c.maxPointsPerSemester,
        totalPoints: fromCents(c.awardedCents),
        rawPoints: fromCents(c.rawCents),
        eventCount: c.eventCount,
      })),
      records,
    };
  }

  async getStudentPointsForActor(
    actor: AuthUserDTO,
    targetUserIdRaw: string,
    query: MyTrainingPointsQueryInput
  ) {
    const targetUserId = parseBigIntId(targetUserIdRaw, 'userId');
    const actorId = parseBigIntId(actor.id, 'userId');

    if (actor.baseRole === 'student' && actorId !== targetUserId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Students can only view their own training points'
      );
    }

    return this.getStudentTrainingPoints(targetUserId, query);
  }

  async listStudentSummaries(
    actor: AuthUserDTO,
    query: TrainingPointSummaryQueryInput
  ): Promise<
    PaginatedResult<{
      userId: string;
      studentCode: string | null;
      fullName: string;
      email: string;
      faculty: string | null;
      className: string | null;
      isActive: boolean;
      semester: string;
      totalPoints: number;
      eventCount: number;
      lastAwardedAt: Date | null;
    }>
  > {
    if (actor.baseRole === 'student') {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Students cannot browse other students training points'
      );
    }

    const where: Prisma.usersWhereInput = { role: 'student' };

    if (query.search) {
      where.OR = [
        { full_name: { contains: query.search, mode: 'insensitive' } },
        { student_code: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.faculty) {
      where.faculty = { contains: query.faculty, mode: 'insensitive' };
    }
    if (query.className) {
      where.class_name = { contains: query.className, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.pageSize;

    const [total, students] = await Promise.all([
      this.prisma.users.count({ where }),
      this.prisma.users.findMany({
        where,
        select: {
          id: true,
          student_code: true,
          full_name: true,
          email: true,
          faculty: true,
          class_name: true,
          is_active: true,
        },
        orderBy: [{ student_code: 'asc' }, { full_name: 'asc' }],
        skip,
        take: query.pageSize,
      }),
    ]);

    const userIds = students.map((s) => s.id);
    const aggregates =
      userIds.length === 0
        ? []
        : await this.prisma.training_points.groupBy({
            by: ['user_id'],
            where: {
              user_id: { in: userIds },
              ...(query.semester ? { semester: query.semester } : {}),
            },
            _sum: { points: true },
            _count: { _all: true },
            _max: { awarded_at: true },
          });

    const aggMap = new Map(aggregates.map((agg) => [agg.user_id.toString(), agg]));

    const items = students.map((student) => {
      const agg = aggMap.get(student.id.toString());
      return {
        userId: student.id.toString(),
        studentCode: student.student_code,
        fullName: student.full_name,
        email: student.email,
        faculty: student.faculty,
        className: student.class_name,
        isActive: student.is_active,
        semester: query.semester || 'all',
        totalPoints: agg ? fromCents(toCents(agg._sum.points)) : 0,
        eventCount: agg ? agg._count._all : 0,
        lastAwardedAt: agg?._max.awarded_at ?? null,
      };
    });

    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }
}
