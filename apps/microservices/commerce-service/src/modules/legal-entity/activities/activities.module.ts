import { Module } from '@nestjs/common';
import { LeActivitiesController } from './activities.controller';

@Module({
  controllers: [LeActivitiesController],
})
export class LeActivitiesModule {}
