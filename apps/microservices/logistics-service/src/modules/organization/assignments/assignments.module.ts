import { ProviderAccountsDomainModule } from '@domain/provider-accounts/provider-accounts.module';
import { ProviderAssignmentsDomainModule } from '@domain/provider-assignments/provider-assignments.module';
import { Module } from '@nestjs/common';
import { AssignmentsRootController } from './root/assignments-root.controller';
import { AssignmentsRootService } from './root/services/assignments-root.service';

@Module({
  imports: [ProviderAssignmentsDomainModule, ProviderAccountsDomainModule],
  controllers: [AssignmentsRootController],
  providers: [AssignmentsRootService],
})
export class OrgAssignmentsModule {}
