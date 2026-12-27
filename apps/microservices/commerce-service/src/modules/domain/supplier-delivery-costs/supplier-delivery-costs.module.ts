import { Module } from '@nestjs/common';
import { SupplierDeliveryCostsDomainRepository } from './repositories/supplier-delivery-costs.repository';
import { SupplierDeliveryCostsDomainService } from './services/supplier-delivery-costs.service';

@Module({
  providers: [SupplierDeliveryCostsDomainService, SupplierDeliveryCostsDomainRepository],
  exports: [SupplierDeliveryCostsDomainService],
})
export class SupplierDeliveryCostsDomainModule {}
