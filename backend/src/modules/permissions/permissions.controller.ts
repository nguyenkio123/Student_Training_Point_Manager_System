import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import { RequirePermissions } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import type { PermissionDTO } from '@/common/types/auth.types';
import { PermissionsRepository } from './permissions.repository';

@ApiTags('Permissions')
@ApiBearerAuth()
@Controller('permissions')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PermissionsController {
  constructor(private readonly permissionsRepository: PermissionsRepository) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ROLES_READ)
  @ApiOperation({ summary: 'List all permissions grouped by module (1-4)' })
  async listPermissions() {
    const items = await this.permissionsRepository.listAllPermissions();

    const groups: Record<string, PermissionDTO[]> = {
      module1: [],
      module2: [],
      module3: [],
      module4: [],
    };

    for (const perm of items) {
      if (groups[perm.module]) {
        groups[perm.module].push(perm);
      } else {
        groups[perm.module] = [perm];
      }
    }

    return { data: { items, groups } };
  }
}
