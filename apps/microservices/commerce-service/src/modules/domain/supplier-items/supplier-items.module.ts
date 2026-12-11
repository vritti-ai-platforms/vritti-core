import { Module } from '@nestjs/common';
import { SourcingRulesDomainRepository } from './repositories/sourcing-rules.repository';
import { SupplierItemsDomainRepository } from './repositories/supplier-items.repository';
import { SupplierItemsDomainService } from './services/supplier-items.service';

@Module({
  providers: [SupplierItemsDomainService, SupplierItemsDomainRepository, SourcingRulesDomainRepository],
  exports: [SupplierItemsDomainService, SupplierItemsDomainRepository],
})
export class SupplierItemsDomainModule {}
