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
  createRegistrationSchema,
  registrationListQuerySchema,
  updateRegistrationResultSchema,
  type CreateRegistrationInput,
  type RegistrationListQueryInput,
  type UpdateRegistrationResultInput,
} from '@/common/validations/event.schema';
import { RegistrationsService } from './registrations.service';

@ApiTags('Registrations')
@ApiBearerAuth()
@Controller('registrations')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(PERMISSIONS.REGISTRATIONS_CREATE)
  @ApiOperation({ summary: 'Register the current user for an event' })
  async register(
    @CurrentUser() actor: AuthUserDTO,
    @Body(new ZodValidationPipe(createRegistrationSchema)) input: CreateRegistrationInput
  ) {
    return { data: await this.registrationsService.register(actor, input) };
  }
  @Get('me')
  @RequirePermissions(PERMISSIONS.EVENTS_READ)
  @ApiOperation({ summary: 'List my registrations with results and awarded points' })
  async listMine(@CurrentUser() actor: AuthUserDTO) {
    return { data: await this.registrationsService.listMine(actor) };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.REGISTRATIONS_MANAGE)
  @ApiOperation({ summary: 'List registrations of an event (event manager / admin)' })
  async listForEvent(
    @CurrentUser() actor: AuthUserDTO,
    @Query(new ZodValidationPipe(registrationListQuerySchema)) query: RegistrationListQueryInput
  ) {
    return { data: await this.registrationsService.listForEvent(actor, query) };
  }

  @Patch(':id/result')
  @RequirePermissions(PERMISSIONS.REGISTRATIONS_MANAGE)
  @ApiOperation({ summary: 'Confirm participation: successful / unsuccessful / pending' })
  async updateResult(
    @CurrentUser() actor: AuthUserDTO,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRegistrationResultSchema)) input: UpdateRegistrationResultInput
  ) {
    return { data: await this.registrationsService.updateResult(actor, id, input) };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.REGISTRATIONS_CREATE)
  @ApiOperation({ summary: 'Cancel my registration before the event starts' })
  async cancel(@CurrentUser() actor: AuthUserDTO, @Param('id') id: string) {
    await this.registrationsService.cancel(actor, id);
    return { data: { success: true } };
  }
}
