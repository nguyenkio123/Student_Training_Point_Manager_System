import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import {
  createPointWeightSchema,
  pointWeightQuerySchema,
  updatePointWeightSchema,
  type CreatePointWeightInput,
  type PointWeightQueryInput,
  type UpdatePointWeightInput,
} from '@/common/validations/module3.schema';
import { PointWeightsService } from './point-weights.service';

@ApiTags('Point Weights')
@ApiBearerAuth()
@Controller('point-weights')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PointWeightsController {
  constructor(private readonly pointWeightsService: PointWeightsService) {}

  @Get('meta')
  @RequirePermissions(PERMISSIONS.POINT_RULES_MANAGE)
  @ApiOperation({ summary: 'List event categories and participation types for point rules' })
  async getMeta() {
    return { data: await this.pointWeightsService.getMeta() };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.POINT_RULES_MANAGE)
  @ApiOperation({ summary: 'List configured point weights' })
  async listPointWeights(
    @Query(new ZodValidationPipe(pointWeightQuerySchema)) query: PointWeightQueryInput
  ) {
    return { data: await this.pointWeightsService.listPointWeights(query) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(PERMISSIONS.POINT_RULES_MANAGE)
  @ApiOperation({ summary: 'Create a point weight rule' })
  async createPointWeight(
    @Body(new ZodValidationPipe(createPointWeightSchema)) input: CreatePointWeightInput
  ) {
    return { data: await this.pointWeightsService.createPointWeight(input) };
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.POINT_RULES_MANAGE)
  @ApiOperation({ summary: 'Update a point weight rule' })
  async updatePointWeight(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updatePointWeightSchema)) input: UpdatePointWeightInput
  ) {
    return { data: await this.pointWeightsService.updatePointWeight(id, input) };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.POINT_RULES_MANAGE)
  @ApiOperation({ summary: 'Delete an unused point weight rule' })
  async deletePointWeight(@Param('id') id: string) {
    await this.pointWeightsService.deletePointWeight(id);
    return { data: { success: true } };
  }
}
