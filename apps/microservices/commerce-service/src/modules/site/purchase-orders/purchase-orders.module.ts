import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemMrpsDomainModule } from '@domain/inventory-item-mrps/inventory-item-mrps.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { PurchasingGroupsDomainModule } from '@domain/purchasing-groups/purchasing-groups.module';
import { PurchasingOrgSupplierSettingsDomainModule } from '@domain/purchasing-org-supplier-settings/purchasing-org-supplier-settings.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteInternalSupplyModule } from '@/modules/site/internal-supply/internal-supply.module';
import { SitePurchaseOrderingModule } from '@/modules/site/purchase-ordering/purchase-ordering.module';
import { SitePurchaseProgressModule } from '@/modules/site/purchase-progress/purchase-progress.module';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { PurchaseOrdersApprovalService } from './approval/services/purchase-orders-approval.service';
import { PurchaseOrdersBillingController } from './billing/root/purchase-orders-billing.controller';
import { PurchaseOrdersDeliveryCostsController } from './delivery-costs/purchase-orders-delivery-costs.controller';
import { PurchaseOrdersDeliveryCostsService } from './delivery-costs/services/purchase-orders-delivery-costs.service';
import { PurchaseOrdersGoodsReceiptsController } from './goods-receipts/purchase-orders-goods-receipts.controller';
import { PurchaseOrdersInboundDeliveriesController } from './inbound-deliveries/purchase-orders-inbound-deliveries.controller';
import { PurchaseOrdersItemsController } from './items/purchase-orders-items.controller';
import { PurchaseOrdersItemsService } from './items/services/purchase-orders-items.service';
import { PurchaseOrdersReceiptsController } from './receipts/purchase-orders-receipts.controller';
import { PurchaseOrdersReceiptsService } from './receipts/services/purchase-orders-receipts.service';
import { PurchaseOrdersRootController } from './root/purchase-orders-root.controller';
import { PurchaseOrdersService } from './root/services/purchase-orders-root.service';
import { PurchaseOrdersScheduleLinesController } from './schedule-lines/purchase-orders-schedule-lines.controller';
import { PurchaseOrdersScheduleLinesService } from './schedule-lines/services/purchase-orders-schedule-lines.service';

@Module({
  imports: [
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    GoodsReceiptsDomainModule,
    InboundDeliveriesDomainModule,
    InventoryItemSitesDomainModule,
    InventoryItemMrpsDomainModule,
    SuppliersDomainModule,
    SupplierItemsDomainModule,
    SupplierItemPricesDomainModule,
    SupplierTermsDomainModule,
    UomConversionsDomainModule,
    SupplierBillingDomainModule,
    PurchasingGroupsDomainModule,
    PurchasingOrgSupplierSettingsDomainModule,
    PurchasesDomainModule,
    SitePurchaseProgressModule,
    SitePurchaseOrderingModule,
    SiteInternalSupplyModule,
    SitePurchasingRulesModule,
  ],
  controllers: [
    PurchaseOrdersRootController,
    PurchaseOrdersItemsController,
    PurchaseOrdersScheduleLinesController,
    PurchaseOrdersReceiptsController,
    PurchaseOrdersGoodsReceiptsController,
    PurchaseOrdersInboundDeliveriesController,
    PurchaseOrdersBillingController,
    PurchaseOrdersDeliveryCostsController,
  ],
  providers: [
    PurchaseOrdersService,
    PurchaseOrdersApprovalService,
    PurchaseOrdersItemsService,
    PurchaseOrdersScheduleLinesService,
    PurchaseOrdersReceiptsService,
    PurchaseOrdersDeliveryCostsService,
  ],
  exports: [
    PurchaseOrdersService,
    PurchaseOrdersApprovalService,
    PurchaseOrdersItemsService,
    PurchaseOrdersScheduleLinesService,
    PurchaseOrdersReceiptsService,
    PurchaseOrdersDeliveryCostsService,
  ],
})
export class SitePurchaseOrdersModule {}
