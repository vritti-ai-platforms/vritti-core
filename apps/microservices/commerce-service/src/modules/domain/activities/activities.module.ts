import { Module } from '@nestjs/common';
import { ActivitiesDomainService } from './services/activities.service';

@Module({
  providers: [ActivitiesDomainService],
  exports: [ActivitiesDomainService],
})
export class ActivitiesDomainModule {}
