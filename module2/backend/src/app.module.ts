import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '@/modules/auth/auth.module';
import { DashboardModule } from '@/modules/dashboard/dashboard.module';
import { EventsModule } from '@/modules/events/events.module';
import { HealthModule } from '@/modules/health/health.module';
import { PermissionsModule } from '@/modules/permissions/permissions.module';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { ProfileModule } from '@/modules/profile/profile.module';
import { RegistrationsModule } from '@/modules/registrations/registrations.module';
import { RolesModule } from '@/modules/roles/roles.module';
import { UsersModule } from '@/modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    AuthModule,
    ProfileModule,
    DashboardModule,
    EventsModule,
    RegistrationsModule,
    HealthModule,
  ],
})
export class AppModule {}
