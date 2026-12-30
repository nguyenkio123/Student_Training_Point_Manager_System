import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { AppException } from '@/common/errors/app.exception';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import { restoreSchema } from '@/common/validations/module4.schema';
import { BackupsService } from './backups.service';

const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

@ApiTags('Backups')
@ApiBearerAuth()
@Controller('backups')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.SYSTEM_BACKUP_RESTORE)
export class BackupsController {
  constructor(private readonly backupsService: BackupsService) {}

  @Get()
  @ApiOperation({ summary: 'Recent backup and restore history' })
  async history(@CurrentUser() actor: AuthUserDTO) {
    return { data: await this.backupsService.history(actor) };
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create a full data backup and download it as JSON' })
  async create(@CurrentUser() actor: AuthUserDTO) {
    const backup = await this.backupsService.create(actor);
    const stamp = backup.createdAt.slice(0, 19).replace(/[:T]/g, '-');
    const buffer = Buffer.from(JSON.stringify(backup));
    return new StreamableFile(buffer, {
      type: 'application/json',
      disposition: `attachment; filename="backup-${stamp}.json"`,
      length: buffer.length,
    });
  }

  @Post('restore')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Replace all data with the contents of a backup file' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BACKUP_BYTES, files: 1 } }))
  async restore(
    @CurrentUser() actor: AuthUserDTO,
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Body(new ZodValidationPipe(restoreSchema)) _body: { confirm: 'RESTORE' }
  ) {
    if (!file) {
      throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_BACKUP', 'Backup file is required');
    }
    return { data: await this.backupsService.restore(actor, file.buffer.toString('utf8')) };
  }
}
