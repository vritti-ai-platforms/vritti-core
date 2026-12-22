import { Module } from '@nestjs/common';
import { OrgActivitiesController } from './activities.controller';

@Module({
  controllers: [OrgActivitiesController],
})
export class OrgActivitiesModule {}
