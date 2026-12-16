import { ProviderAccountsDomainModule } from '@domain/provider-accounts/provider-accounts.module';
import { ProviderAssignmentsDomainModule } from '@domain/provider-assignments/provider-assignments.module';
import { Module } from '@nestjs/common';
import { CouriersRootController } from './root/couriers-root.controller';
import { CouriersRootService } from './root/services/couriers-root.service';

@Module({
  imports: [ProviderAssignmentsDomainModule, ProviderAccountsDomainModule],
  controllers: [CouriersRootController],
  providers: [CouriersRootService],
})
export class OrgCouriersModule {}
