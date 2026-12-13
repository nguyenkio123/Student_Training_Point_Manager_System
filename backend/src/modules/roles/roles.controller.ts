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
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import {
  assignRolePermissionsSchema,
  createRoleSchema,
  updateRoleSchema,
  type AssignRolePermissionsInput,
  type CreateRoleInput,
  type UpdateRoleInput,
} from '@/common/validations/role.schema';
import { RolesService } from './roles.service';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequireAnyPermission(PERMISSIONS.ROLES_READ, PERMISSIONS.USERS_READ)
  @ApiOperation({ summary: 'List all system and custom roles' })
  async listRoles() {
    const roles = await this.rolesService.listRoles();
    return { data: roles };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(PERMISSIONS.ROLES_CREATE)
  @ApiOperation({ summary: 'Create a custom system role' })
  async createRole(
    @Body(new ZodValidationPipe(createRoleSchema)) input: CreateRoleInput
  ) {
    const role = await this.rolesService.createSystemRole(input);
    return { data: role };
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.ROLES_READ)
  @ApiOperation({ summary: 'Get role detail and assigned permissions' })
  async getRole(@Param('id') id: string) {
    const role = await this.rolesService.getRoleById(id);
    return { data: role };
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.ROLES_UPDATE)
  @ApiOperation({ summary: 'Update role metadata' })
  async updateRole(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRoleSchema)) input: UpdateRoleInput
  ) {
    const updated = await this.rolesService.updateSystemRole(id, input);
    return { data: updated };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.ROLES_DELETE)
  @ApiOperation({ summary: 'Delete an unused custom role' })
  async deleteRole(@Param('id') id: string) {
    await this.rolesService.deleteSystemRole(id);
    return { data: { success: true } };
  }

  @Put(':id/permissions')
  @RequirePermissions(PERMISSIONS.PERMISSIONS_ASSIGN)
  @ApiOperation({ summary: 'Replace permissions assigned to a role' })
  async assignPermissions(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignRolePermissionsSchema))
    input: AssignRolePermissionsInput
  ) {
    const updated = await this.rolesService.assignPermissionsToRole(
      id,
      input.permissionIds
    );
    return { data: updated };
  }
}
