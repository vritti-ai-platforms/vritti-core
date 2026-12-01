import { Module } from '@nestjs/common';
import { SupplierPurchasingOrgsDomainRepository } from './repositories/supplier-purchasing-orgs.repository';
import { SupplierPurchasingOrgsDomainService } from './services/supplier-purchasing-orgs.service';

@Module({
  providers: [SupplierPurchasingOrgsDomainService, SupplierPurchasingOrgsDomainRepository],
  exports: [SupplierPurchasingOrgsDomainService],
})
export class SupplierPurchasingOrgsDomainModule {}
