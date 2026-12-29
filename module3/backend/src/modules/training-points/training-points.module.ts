import { Module } from '@nestjs/common';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { TrainingPointsController } from './training-points.controller';
import { TrainingPointsService } from './training-points.service';

@Module({
  imports: [PrismaModule],
  controllers: [TrainingPointsController],
  providers: [TrainingPointsService],
  exports: [TrainingPointsService],
})
export class TrainingPointsModule {}
