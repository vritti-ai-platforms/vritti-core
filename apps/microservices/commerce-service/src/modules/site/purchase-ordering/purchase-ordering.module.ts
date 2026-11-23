import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { PurchaseItemAllocationsDomainModule } from '@domain/purchase-item-allocations/purchase-item-allocations.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { SupplierEnrollmentsDomainModule } from '@domain/supplier-enrollments/supplier-enrollments.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { Module } from '@nestjs/common';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { PurchaseOrderingService } from './services/purchase-ordering.service';

@Module({
  imports: [
    InboundDeliveriesDomainModule,
    GoodsReceiptsDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    PurchaseItemAllocationsDomainModule,
    SupplierEnrollmentsDomainModule,
    SupplierItemsDomainModule,
    SitePurchasingRulesModule,
  ],
  providers: [PurchaseOrderingService],
  exports: [PurchaseOrderingService],
})
export class SitePurchaseOrderingModule {}
