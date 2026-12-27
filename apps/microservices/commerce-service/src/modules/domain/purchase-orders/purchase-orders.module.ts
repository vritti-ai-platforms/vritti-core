import { Module } from '@nestjs/common';
import { PurchaseOrderDeliveryCostsDomainRepository } from './repositories/purchase-order-delivery-costs.repository';
import { PurchaseOrdersDomainRepository } from './repositories/purchase-orders.repository';
import { PurchaseOrderDeliveryCostsDomainService } from './services/purchase-order-delivery-costs.service';
import { PurchaseOrdersDomainService } from './services/purchase-orders.service';

@Module({
  providers: [
    PurchaseOrdersDomainService,
    PurchaseOrdersDomainRepository,
    PurchaseOrderDeliveryCostsDomainService,
    PurchaseOrderDeliveryCostsDomainRepository,
  ],
  exports: [PurchaseOrdersDomainService, PurchaseOrdersDomainRepository, PurchaseOrderDeliveryCostsDomainService],
})
export class PurchaseOrdersDomainModule {}
