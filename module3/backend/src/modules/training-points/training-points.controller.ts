import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { parseBigIntId } from '@/common/utils/bigint';
import {
  calculateTrainingPointsSchema,
  myTrainingPointsQuerySchema,
  trainingPointSummaryQuerySchema,
  type CalculateTrainingPointsInput,
  type MyTrainingPointsQueryInput,
  type TrainingPointSummaryQueryInput,
} from '@/common/validations/module3.schema';
import { TrainingPointsService } from './training-points.service';

@ApiTags('Training Points')
@ApiBearerAuth()
@Controller('training-points')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TrainingPointsController {
  constructor(private readonly trainingPointsService: TrainingPointsService) {}

  @Get('meta')
  @RequirePermissions(PERMISSIONS.TRAINING_POINTS_READ)
  @ApiOperation({ summary: 'List available semesters and faculties for filtering' })
  async getMeta() {
    return { data: await this.trainingPointsService.getMeta() };
  }

  @Get('me')
  @RequirePermissions(PERMISSIONS.TRAINING_POINTS_READ)
  @ApiOperation({ summary: 'Get current user training points breakdown' })
  async getMyTrainingPoints(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(myTrainingPointsQuerySchema)) query: MyTrainingPointsQueryInput
  ) {
    return {
      data: await this.trainingPointsService.getStudentTrainingPoints(
        parseBigIntId(actor.id, 'userId'),
        query
      ),
    };
  }

  @Get('summary')
  @RequirePermissions(PERMISSIONS.TRAINING_POINTS_READ)
  @ApiOperation({ summary: 'List paginated student training point summaries (staff)' })
  async listSummaries(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(trainingPointSummaryQuerySchema))
    query: TrainingPointSummaryQueryInput
  ) {
    const result = await this.trainingPointsService.listStudentSummaries(actor, query);
    return {
      data: result.items,
      meta: {
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
      },
    };
  }

  @Post('calculate')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.TRAINING_POINTS_CALCULATE)
  @ApiOperation({ summary: 'Calculate and synchronize training points for a semester or event' })
  async calculatePoints(
    @Body(new ZodValidationPipe(calculateTrainingPointsSchema))
    input: CalculateTrainingPointsInput
  ) {
    return { data: await this.trainingPointsService.calculatePoints(input) };
  }

  @Get('students/:userId')
  @RequirePermissions(PERMISSIONS.TRAINING_POINTS_READ)
  @ApiOperation({ summary: 'Get training points detail for a student' })
  async getStudentPoints(
    @CurrentUser() actor: AuthUserDTO,
    @Param('userId') userId: string,
    @Query(new ZodValidationPipe(myTrainingPointsQuerySchema)) query: MyTrainingPointsQueryInput
  ) {
    return {
      data: await this.trainingPointsService.getStudentPointsForActor(actor, userId, query),
    };
  }
}
