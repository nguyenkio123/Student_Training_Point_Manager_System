import { Controller, Get, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { reportQuerySchema, type ReportQueryInput } from '@/common/validations/module4.schema';
import { ReportsService } from './reports.service';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function xlsxFile(buffer: Buffer, name: string, semester: string) {
  const filename = `${name}-${semester || 'all'}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new StreamableFile(buffer, {
    type: XLSX_MIME,
    disposition: `attachment; filename="${filename}"`,
    length: buffer.length,
  });
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.REPORTS_EXPORT)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('meta')
  @ApiOperation({ summary: 'Filter options for reports' })
  async getMeta(@CurrentUser() actor: AuthUserDTO) {
    return { data: await this.reportsService.getMeta(actor) };
  }

  @Get('training-points')
  @ApiOperation({ summary: 'Export training point report (.xlsx)' })
  async trainingPoints(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQueryInput
  ) {
    const buffer = await this.reportsService.exportTrainingPoints(actor, query);
    return xlsxFile(buffer, 'training-points', query.semester);
  }

  @Get('participation')
  @ApiOperation({ summary: 'Export event participation report (.xlsx)' })
  async participation(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(reportQuerySchema)) query: ReportQueryInput
  ) {
    const buffer = await this.reportsService.exportParticipation(actor, query);
    return xlsxFile(buffer, 'participation', query.semester);
  }
}
