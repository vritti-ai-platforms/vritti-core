import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { SupplierInvoicesDomainModule } from '@domain/supplier-invoices/supplier-invoices.module';
import { Module } from '@nestjs/common';
import { SitePurchaseOrdersModule } from '@/modules/site/purchase-orders/purchase-orders.module';
import { LePurchaseOrdersApprovalController } from './approval/purchase-orders-approval.controller';
import { LePurchaseOrdersGoodsReceiptsController } from './goods-receipts/purchase-orders-goods-receipts.controller';
import { LePurchaseOrdersInboundDeliveriesController } from './inbound-deliveries/purchase-orders-inbound-deliveries.controller';
import { LePurchaseOrdersInvoicesController } from './invoices/root/purchase-orders-invoices.controller';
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
    SupplierInvoicesDomainModule,
  ],
  controllers: [
    LePurchaseOrdersRootController,
    LePurchaseOrdersApprovalController,
    LePurchaseOrdersItemsController,
    LePurchaseOrdersScheduleLinesController,
    LePurchaseOrdersReceiptsController,
    LePurchaseOrdersGoodsReceiptsController,
    LePurchaseOrdersInboundDeliveriesController,
    LePurchaseOrdersInvoicesController,
  ],
})
export class LePurchaseOrdersModule {}
