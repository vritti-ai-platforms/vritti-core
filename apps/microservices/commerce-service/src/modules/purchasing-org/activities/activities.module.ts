import { Module } from '@nestjs/common';
import { PoActivitiesController } from './activities.controller';

@Module({
  controllers: [PoActivitiesController],
})
export class PoActivitiesModule {}
