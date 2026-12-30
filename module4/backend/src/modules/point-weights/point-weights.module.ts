import { Module } from '@nestjs/common';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { PointWeightsController } from './point-weights.controller';
import { PointWeightsService } from './point-weights.service';

@Module({
  imports: [PrismaModule],
  controllers: [PointWeightsController],
  providers: [PointWeightsService],
  exports: [PointWeightsService],
})
export class PointWeightsModule {}
