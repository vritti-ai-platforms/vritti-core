import { Module } from '@nestjs/common';
import { UserActivitiesController } from './activities.controller';

@Module({
  controllers: [UserActivitiesController],
})
export class UserActivitiesModule {}
