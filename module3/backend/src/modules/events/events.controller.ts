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
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import {
  createEventSchema,
  eventQuerySchema,
  updateEventSchema,
  type CreateEventInput,
  type EventQueryInput,
  type UpdateEventInput,
} from '@/common/validations/event.schema';
import { EventsService } from './events.service';

@ApiTags('Events')
@ApiBearerAuth()
@Controller('events')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}
  @Get('meta')
  @RequirePermissions(PERMISSIONS.EVENTS_READ)
  @ApiOperation({ summary: 'List event categories and participation types' })
  async getMeta() {
    return { data: await this.eventsService.listMeta() };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.EVENTS_READ)
  @ApiOperation({ summary: 'Search, filter, and paginate events' })
  async listEvents(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(eventQuerySchema)) query: EventQueryInput
  ) {
    const result = await this.eventsService.listEvents(actor, query);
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
  @RequirePermissions(PERMISSIONS.EVENTS_READ)
  @ApiOperation({ summary: 'Get event details' })
  async getEvent(@CurrentUser() actor: AuthUserDTO, @Param('id') id: string) {
    return { data: await this.eventsService.getEvent(actor, id) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(PERMISSIONS.EVENTS_MANAGE)
  @ApiOperation({ summary: 'Create an event' })
  async createEvent(
    @CurrentUser() actor: AuthUserDTO,
    @Body(new ZodValidationPipe(createEventSchema)) input: CreateEventInput
  ) {
    return { data: await this.eventsService.createEvent(actor, input) };
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.EVENTS_MANAGE)
  @ApiOperation({ summary: 'Update an event' })
  async updateEvent(
    @CurrentUser() actor: AuthUserDTO,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEventSchema)) input: UpdateEventInput
  ) {
    return { data: await this.eventsService.updateEvent(actor, id, input) };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.EVENTS_MANAGE)
  @ApiOperation({ summary: 'Delete an event without registrations' })
  async deleteEvent(@CurrentUser() actor: AuthUserDTO, @Param('id') id: string) {
    await this.eventsService.deleteEvent(actor, id);
    return { data: { success: true } };
  }
}
