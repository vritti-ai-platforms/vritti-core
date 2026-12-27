import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { Module } from '@nestjs/common';
import { SitePurchaseOrdersModule } from '@/modules/site/purchase-orders/purchase-orders.module';
import { PoPurchaseOrdersApprovalController } from './approval/purchase-orders-approval.controller';
import { PoPurchaseOrdersBillingController } from './billing/purchase-orders-billing.controller';
import { PoPurchaseOrdersDeliveryCostsController } from './delivery-costs/purchase-orders-delivery-costs.controller';
import { PoPurchaseOrdersGoodsReceiptsController } from './goods-receipts/purchase-orders-goods-receipts.controller';
import { PoPurchaseOrdersInboundDeliveriesController } from './inbound-deliveries/purchase-orders-inbound-deliveries.controller';
import { PoPurchaseOrdersItemsController } from './items/purchase-orders-items.controller';
import { PoPurchaseOrdersRootController } from './root/purchase-orders-root.controller';
import { PoPurchaseOrdersService } from './root/services/po-purchase-orders.service';

@Module({
  imports: [
    SitePurchaseOrdersModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    GoodsReceiptsDomainModule,
    InboundDeliveriesDomainModule,
    SupplierBillingDomainModule,
  ],
  controllers: [
    PoPurchaseOrdersRootController,
    PoPurchaseOrdersApprovalController,
    PoPurchaseOrdersItemsController,
    PoPurchaseOrdersInboundDeliveriesController,
    PoPurchaseOrdersGoodsReceiptsController,
    PoPurchaseOrdersBillingController,
    PoPurchaseOrdersDeliveryCostsController,
  ],
  providers: [PoPurchaseOrdersService],
})
export class PoPurchaseOrdersModule {}
