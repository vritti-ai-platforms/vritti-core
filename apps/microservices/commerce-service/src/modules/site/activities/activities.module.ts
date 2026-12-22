import { Module } from '@nestjs/common';
import { SiteActivitiesController } from './activities.controller';

@Module({
  controllers: [SiteActivitiesController],
})
export class SiteActivitiesModule {}
