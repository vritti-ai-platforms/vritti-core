import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemMrpsDomainModule } from '@domain/inventory-item-mrps/inventory-item-mrps.module';
import { PurchaseItemAllocationsDomainModule } from '@domain/purchase-item-allocations/purchase-item-allocations.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { StockTransfersDomainModule } from '@domain/stock-transfers/stock-transfers.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { Module } from '@nestjs/common';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { PurchaseOrderingService } from './services/purchase-ordering.service';
import { StockTransferOrderingService } from './services/stock-transfer-ordering.service';

@Module({
  imports: [
    InboundDeliveriesDomainModule,
    GoodsReceiptsDomainModule,
    InventoryItemMrpsDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    PurchaseItemAllocationsDomainModule,
    SupplierTermsDomainModule,
    SupplierItemsDomainModule,
    StockTransfersDomainModule,
    SitePurchasingRulesModule,
  ],
  providers: [PurchaseOrderingService, StockTransferOrderingService],
  exports: [PurchaseOrderingService, StockTransferOrderingService],
})
export class SitePurchaseOrderingModule {}
