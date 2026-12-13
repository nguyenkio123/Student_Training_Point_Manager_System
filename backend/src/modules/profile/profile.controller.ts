import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AuthUserDTO } from '@/common/types/auth.types';
import {
  updatePasswordSchema,
  updateProfileSchema,
  type UpdatePasswordInput,
  type UpdateProfileInput,
} from '@/common/validations/profile.schema';
import { ProfileService } from './profile.service';

@ApiTags('Profile')
@ApiBearerAuth()
@Controller('profile')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated user profile' })
  getProfile(@CurrentUser() user: AuthUserDTO) {
    return { data: user };
  }

  @Patch()
  @ApiOperation({ summary: 'Update editable profile fields (fullName, faculty, className)' })
  async updateProfile(
    @CurrentUser() user: AuthUserDTO,
    @Body(new ZodValidationPipe(updateProfileSchema)) input: UpdateProfileInput
  ) {
    const updated = await this.profileService.updateProfile(user.id, input);
    return { data: updated };
  }

  @Patch('password')
  @ApiOperation({ summary: 'Update authenticated user password' })
  async updatePassword(
    @CurrentUser() user: AuthUserDTO,
    @Body(new ZodValidationPipe(updatePasswordSchema)) input: UpdatePasswordInput
  ) {
    await this.profileService.updatePassword(user.id, input);
    return { data: { success: true } };
  }
}
