import { Module } from '@nestjs/common';
import { PurchaseOrderItemsDomainRepository } from './repositories/purchase-order-items.repository';
import { PurchaseOrderScheduleLinesDomainRepository } from './repositories/purchase-order-schedule-lines.repository';
import { PurchaseOrderItemsDomainService } from './services/purchase-order-items.service';
import { PurchaseOrderScheduleLinesDomainService } from './services/purchase-order-schedule-lines.service';

@Module({
  providers: [
    PurchaseOrderItemsDomainService,
    PurchaseOrderScheduleLinesDomainService,
    PurchaseOrderItemsDomainRepository,
    PurchaseOrderScheduleLinesDomainRepository,
  ],
  exports: [
    PurchaseOrderItemsDomainService,
    PurchaseOrderScheduleLinesDomainService,
    PurchaseOrderItemsDomainRepository,
    PurchaseOrderScheduleLinesDomainRepository,
  ],
})
export class PurchaseOrderItemsDomainModule {}
