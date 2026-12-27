import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { Module } from '@nestjs/common';
import { SitePurchaseOrdersModule } from '@/modules/site/purchase-orders/purchase-orders.module';
import { LePurchaseOrdersApprovalController } from './approval/purchase-orders-approval.controller';
import { LePurchaseOrdersBillingController } from './billing/root/purchase-orders-billing.controller';
import { LePurchaseOrdersDeliveryCostsController } from './delivery-costs/purchase-orders-delivery-costs.controller';
import { LePurchaseOrdersGoodsReceiptsController } from './goods-receipts/purchase-orders-goods-receipts.controller';
import { LePurchaseOrdersInboundDeliveriesController } from './inbound-deliveries/purchase-orders-inbound-deliveries.controller';
import { LePurchaseOrdersItemsController } from './items/purchase-orders-items.controller';
import { LePurchaseOrdersReceiptsController } from './receipts/purchase-orders-receipts.controller';
import { LePurchaseOrdersRootController } from './root/purchase-orders-root.controller';
import { LePurchaseOrdersScheduleLinesController } from './schedule-lines/purchase-orders-schedule-lines.controller';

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
    LePurchaseOrdersRootController,
    LePurchaseOrdersApprovalController,
    LePurchaseOrdersItemsController,
    LePurchaseOrdersScheduleLinesController,
    LePurchaseOrdersReceiptsController,
    LePurchaseOrdersGoodsReceiptsController,
    LePurchaseOrdersInboundDeliveriesController,
    LePurchaseOrdersBillingController,
    LePurchaseOrdersDeliveryCostsController,
  ],
})
export class LePurchaseOrdersModule {}
