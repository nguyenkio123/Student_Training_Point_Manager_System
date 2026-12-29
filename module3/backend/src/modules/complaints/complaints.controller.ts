import {
  Body,
  Controller,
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
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import {
  complaintQuerySchema,
  createComplaintSchema,
  resolveComplaintSchema,
  type ComplaintQueryInput,
  type CreateComplaintInput,
  type ResolveComplaintInput,
} from '@/common/validations/module3.schema';
import { ComplaintsService } from './complaints.service';

@ApiTags('Complaints')
@ApiBearerAuth()
@Controller('complaints')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ComplaintsController {
  constructor(private readonly complaintsService: ComplaintsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(PERMISSIONS.COMPLAINTS_CREATE)
  @ApiOperation({ summary: 'Submit a new training point complaint' })
  async createComplaint(
    @CurrentUser() actor: AuthUserDTO,
    @Body(new ZodValidationPipe(createComplaintSchema)) input: CreateComplaintInput
  ) {
    return { data: await this.complaintsService.createComplaint(actor, input) };
  }

  @Get('me')
  @RequirePermissions(PERMISSIONS.COMPLAINTS_CREATE)
  @ApiOperation({ summary: 'List current user complaints' })
  async listMyComplaints(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(complaintQuerySchema)) query: ComplaintQueryInput
  ) {
    const result = await this.complaintsService.listMyComplaints(actor, query);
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

  @Get()
  @RequirePermissions(PERMISSIONS.COMPLAINTS_MANAGE)
  @ApiOperation({ summary: 'List all student complaints (staff)' })
  async listComplaints(
    @Query(new ZodValidationPipe(complaintQuerySchema)) query: ComplaintQueryInput
  ) {
    const result = await this.complaintsService.listComplaints(query);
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

  @Get(':id')
  @ApiOperation({ summary: 'Get complaint detail (owner or complaint manager)' })
  async getComplaint(@CurrentUser() actor: AuthUserDTO, @Param('id') id: string) {
    return { data: await this.complaintsService.getComplaint(actor, id) };
  }

  @Patch(':id/resolve')
  @RequirePermissions(PERMISSIONS.COMPLAINTS_MANAGE)
  @ApiOperation({ summary: 'Review, resolve, or reject a complaint and optionally sync points' })
  async resolveComplaint(
    @CurrentUser() actor: AuthUserDTO,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(resolveComplaintSchema)) input: ResolveComplaintInput
  ) {
    return { data: await this.complaintsService.resolveComplaint(actor, id, input) };
  }
}
