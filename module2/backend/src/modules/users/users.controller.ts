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
  adminResetPasswordSchema,
  createUserSchema,
  toggleUserStatusSchema,
  updateUserSchema,
  userQuerySchema,
  type AdminResetPasswordInput,
  type CreateUserInput,
  type ToggleUserStatusInput,
  type UpdateUserInput,
  type UserQueryInput,
} from '@/common/validations/user.schema';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: 'Search, filter, and paginate user accounts' })
  async listUsers(
    @Query(new ZodValidationPipe(userQuerySchema)) query: UserQueryInput
  ) {
    const result = await this.usersService.listUsers(query);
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

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(PERMISSIONS.USERS_CREATE)
  @ApiOperation({ summary: 'Create a new user account' })
  async createUser(
    @Body(new ZodValidationPipe(createUserSchema)) input: CreateUserInput
  ) {
    const user = await this.usersService.createUserAccount(input);
    return { data: user };
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: 'Get user account details' })
  async getUser(@Param('id') id: string) {
    const user = await this.usersService.getUserById(id);
    return { data: user };
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.USERS_UPDATE)
  @ApiOperation({ summary: 'Update user profile metadata and role' })
  async updateUser(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) input: UpdateUserInput
  ) {
    const updated = await this.usersService.updateUserAccount(id, input);
    return { data: updated };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.USERS_DELETE)
  @ApiOperation({ summary: 'Delete a user account' })
  async deleteUser(
    @CurrentUser() actor: AuthUserDTO,
    @Param('id') id: string
  ) {
    await this.usersService.deleteUserAccount(actor.id, id);
    return { data: { success: true } };
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.USERS_TOGGLE_STATUS)
  @ApiOperation({ summary: 'Lock or unlock a user account' })
  async toggleStatus(
    @CurrentUser() actor: AuthUserDTO,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(toggleUserStatusSchema)) input: ToggleUserStatusInput
  ) {
    const updated = await this.usersService.toggleUserAccountStatus(
      actor.id,
      id,
      input.isActive
    );
    return { data: updated };
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.USERS_RESET_PASSWORD)
  @ApiOperation({ summary: 'Reset user password (custom or auto-generated)' })
  async resetPassword(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adminResetPasswordSchema)) input: AdminResetPasswordInput
  ) {
    const result = await this.usersService.resetUserAccountPassword(id, input);
    return { data: result };
  }
}
