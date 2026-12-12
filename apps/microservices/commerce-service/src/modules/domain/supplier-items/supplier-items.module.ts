import { Module } from '@nestjs/common';
import { SourcingRulesDomainRepository } from './repositories/sourcing-rules.repository';
import { SourcingTimelineRepository } from './repositories/sourcing-timeline.repository';
import { SupplierItemsDomainRepository } from './repositories/supplier-items.repository';
import { SourcingRulesDomainService } from './services/sourcing-rules.service';
import { SupplierItemsDomainService } from './services/supplier-items.service';

@Module({
  providers: [
    SupplierItemsDomainService,
    SourcingRulesDomainService,
    SupplierItemsDomainRepository,
    SourcingRulesDomainRepository,
    SourcingTimelineRepository,
  ],
  exports: [SupplierItemsDomainService, SourcingRulesDomainService, SupplierItemsDomainRepository],
})
export class SupplierItemsDomainModule {}
