import {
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
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import {
  notificationQuerySchema,
  type NotificationQueryInput,
} from '@/common/validations/module4.schema';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.NOTIFICATIONS_READ)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List my notifications' })
  list(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(notificationQuerySchema)) query: NotificationQueryInput
  ) {
    return this.notificationsService.list(actor, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Count my unread notifications' })
  async unreadCount(@CurrentUser() actor: AuthUserDTO) {
    return { data: await this.notificationsService.unreadCount(actor) };
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all my notifications as read' })
  async markAllRead(@CurrentUser() actor: AuthUserDTO) {
    return { data: await this.notificationsService.markAllRead(actor) };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  async markRead(@CurrentUser() actor: AuthUserDTO, @Param('id') id: string) {
    return { data: await this.notificationsService.markRead(actor, id) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete one notification' })
  async remove(@CurrentUser() actor: AuthUserDTO, @Param('id') id: string) {
    return { data: await this.notificationsService.remove(actor, id) };
  }
}
