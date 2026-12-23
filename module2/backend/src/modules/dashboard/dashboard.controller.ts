import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '@/common/constants/permissions';
import { RequireAnyPermission } from '@/common/decorators/permissions.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/common/guards/permissions.guard';
import { UsersRepository } from '@/modules/users/users.repository';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DashboardController {
  constructor(private readonly usersRepository: UsersRepository) {}

  @Get('stats')
  @RequireAnyPermission(PERMISSIONS.USERS_READ, PERMISSIONS.ROLES_READ)
  @ApiOperation({ summary: 'Get live user and role counts for Module 1 dashboard' })
  async getStats() {
    const stats = await this.usersRepository.getDashboardStats();
    return { data: stats };
  }
}
