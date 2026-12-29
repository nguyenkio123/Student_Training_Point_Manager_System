import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CreatePointWeightInput,
  PointWeightQueryInput,
  UpdatePointWeightInput,
} from '@/common/validations/module3.schema';
import { PrismaService } from '@/modules/prisma/prisma.service';

type PointWeightWithRelations = Prisma.point_weightsGetPayload<{
  include: {
    event_categories: true;
    participation_types: true;
  };
}>;

@Injectable()
export class PointWeightsService {
  constructor(private readonly prisma: PrismaService) {}

  private parseId(raw: string, fieldName = 'id'): bigint {
    if (!/^\d+$/.test(raw)) {
      throw new BadRequestException(`Invalid ${fieldName}`);
    }
    return BigInt(raw);
  }

  private formatWeight(row: PointWeightWithRelations) {
    return {
      id: row.id.toString(),
      categoryId: row.category_id.toString(),
      participationTypeId: row.participation_type_id.toString(),
      points: Number(row.points),
      description: row.description,
      category: {
        id: row.event_categories.id.toString(),
        code: row.event_categories.code,
        name: row.event_categories.name,
        maxPointsPerSemester:
          row.event_categories.max_points_per_semester !== null
            ? Number(row.event_categories.max_points_per_semester)
            : null,
      },
      participationType: {
        id: row.participation_types.id.toString(),
        code: row.participation_types.code,
        name: row.participation_types.name,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async getMeta() {
    const [categories, participationTypes] = await Promise.all([
      this.prisma.event_categories.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.participation_types.findMany({ orderBy: { id: 'asc' } }),
    ]);

    return {
      categories: categories.map((c) => ({
        id: c.id.toString(),
        code: c.code,
        name: c.name,
        description: c.description,
        maxPointsPerSemester:
          c.max_points_per_semester !== null
            ? Number(c.max_points_per_semester)
            : null,
      })),
      participationTypes: participationTypes.map((p) => ({
        id: p.id.toString(),
        code: p.code,
        name: p.name,
        description: p.description,
      })),
    };
  }

  async listPointWeights(query: PointWeightQueryInput) {
    const where: Prisma.point_weightsWhereInput = {};

    if (query.categoryId) {
      where.category_id = this.parseId(query.categoryId, 'categoryId');
    }
    if (query.participationTypeId) {
      where.participation_type_id = this.parseId(
        query.participationTypeId,
        'participationTypeId'
      );
    }

    const rows = await this.prisma.point_weights.findMany({
      where,
      include: {
        event_categories: true,
        participation_types: true,
      },
      orderBy: [{ category_id: 'asc' }, { participation_type_id: 'asc' }],
    });

    return rows.map((row) => this.formatWeight(row));
  }

  async createPointWeight(input: CreatePointWeightInput) {
    const categoryId = this.parseId(input.categoryId, 'categoryId');
    const participationTypeId = this.parseId(
      input.participationTypeId,
      'participationTypeId'
    );

    const [category, participationType] = await Promise.all([
      this.prisma.event_categories.findUnique({ where: { id: categoryId } }),
      this.prisma.participation_types.findUnique({
        where: { id: participationTypeId },
      }),
    ]);

    if (!category) {
      throw new NotFoundException('Event category not found');
    }
    if (!participationType) {
      throw new NotFoundException('Participation type not found');
    }

    try {
      const created = await this.prisma.point_weights.create({
        data: {
          category_id: categoryId,
          participation_type_id: participationTypeId,
          points: new Prisma.Decimal(input.points.toFixed(2)),
          description: input.description ?? null,
        },
        include: {
          event_categories: true,
          participation_types: true,
        },
      });
      return this.formatWeight(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A point weight already exists for this category and participation type'
        );
      }
      throw error;
    }
  }

  async updatePointWeight(id: string, input: UpdatePointWeightInput) {
    const weightId = this.parseId(id);
    const existing = await this.prisma.point_weights.findUnique({
      where: { id: weightId },
    });

    if (!existing) {
      throw new NotFoundException('Point weight not found');
    }

    const updated = await this.prisma.point_weights.update({
      where: { id: weightId },
      data: {
        ...(input.points !== undefined
          ? { points: new Prisma.Decimal(input.points.toFixed(2)) }
          : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
      },
      include: {
        event_categories: true,
        participation_types: true,
      },
    });

    return this.formatWeight(updated);
  }

  async deletePointWeight(id: string) {
    const weightId = this.parseId(id);
    const existing = await this.prisma.point_weights.findUnique({
      where: { id: weightId },
    });

    if (!existing) {
      throw new NotFoundException('Point weight not found');
    }

    const [usedRegistrations, usedPoints] = await Promise.all([
      this.prisma.event_registrations.count({
        where: {
          participation_type_id: existing.participation_type_id,
          events: { category_id: existing.category_id },
        },
      }),
      this.prisma.training_points.count({
        where: { point_weight_id: weightId },
      }),
    ]);

    if (usedRegistrations > 0 || usedPoints > 0) {
      throw new ConflictException(
        'Cannot delete point weight already referenced by event registrations or training points'
      );
    }

    await this.prisma.point_weights.delete({ where: { id: weightId } });
  }
}