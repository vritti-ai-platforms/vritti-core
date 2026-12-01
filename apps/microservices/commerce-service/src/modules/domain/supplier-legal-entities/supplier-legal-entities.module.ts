import { Module } from '@nestjs/common';
import { SupplierLegalEntitiesDomainRepository } from './repositories/supplier-legal-entities.repository';
import { SupplierLegalEntitiesDomainService } from './services/supplier-legal-entities.service';

@Module({
  providers: [SupplierLegalEntitiesDomainService, SupplierLegalEntitiesDomainRepository],
  exports: [SupplierLegalEntitiesDomainService],
})
export class SupplierLegalEntitiesDomainModule {}
