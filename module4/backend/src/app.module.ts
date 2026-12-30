import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '@/modules/auth/auth.module';
import { BackupsModule } from '@/modules/backups/backups.module';
import { ComplaintsModule } from '@/modules/complaints/complaints.module';
import { DashboardModule } from '@/modules/dashboard/dashboard.module';
import { EventsModule } from '@/modules/events/events.module';
import { HealthModule } from '@/modules/health/health.module';
import { PermissionsModule } from '@/modules/permissions/permissions.module';
import { NotificationsModule } from '@/modules/notifications/notifications.module';
import { PointWeightsModule } from '@/modules/point-weights/point-weights.module';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { ProfileModule } from '@/modules/profile/profile.module';
import { RegistrationsModule } from '@/modules/registrations/registrations.module';
import { ReportsModule } from '@/modules/reports/reports.module';
import { RolesModule } from '@/modules/roles/roles.module';
import { TrainingPointsModule } from '@/modules/training-points/training-points.module';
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
    PointWeightsModule,
    TrainingPointsModule,
    ComplaintsModule,
    NotificationsModule,
    ReportsModule,
    BackupsModule,
    HealthModule,
  ],
})
export class AppModule {}
