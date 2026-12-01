import { Module } from '@nestjs/common';
import { LogisticsProviderAssignmentDomainRepository } from './repositories/logistics-provider-assignment.repository';
import { LogisticsProviderAssignmentDomainService } from './services/logistics-provider-assignment.service';

@Module({
  providers: [LogisticsProviderAssignmentDomainService, LogisticsProviderAssignmentDomainRepository],
  exports: [LogisticsProviderAssignmentDomainService],
})
export class LogisticsProviderAssignmentDomainModule {}
