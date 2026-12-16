import { Module } from '@nestjs/common';
import { ProviderAssignmentsDomainRepository } from './repositories/provider-assignments.repository';
import { ProviderAssignmentsDomainService } from './services/provider-assignments.service';

@Module({
  providers: [ProviderAssignmentsDomainService, ProviderAssignmentsDomainRepository],
  exports: [ProviderAssignmentsDomainService, ProviderAssignmentsDomainRepository],
})
export class ProviderAssignmentsDomainModule {}
