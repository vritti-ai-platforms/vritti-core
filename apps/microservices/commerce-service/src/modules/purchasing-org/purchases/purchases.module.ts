import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { PurchaseItemAllocationsDomainModule } from '@domain/purchase-item-allocations/purchase-item-allocations.module';
import { PurchaseItemsDomainModule } from '@domain/purchase-items/purchase-items.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { PurchasingGroupsDomainModule } from '@domain/purchasing-groups/purchasing-groups.module';
import { SitePurchasingSettingsDomainModule } from '@domain/site-purchasing-settings/site-purchasing-settings.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteInternalSupplyModule } from '@/modules/site/internal-supply/internal-supply.module';
import { SitePurchaseOrderingModule } from '@/modules/site/purchase-ordering/purchase-ordering.module';
import { SitePurchaseProgressModule } from '@/modules/site/purchase-progress/purchase-progress.module';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { PurchasesItemListController } from './item-list/purchases-item-list.controller';
import { PurchasesItemListService } from './item-list/services/purchases-item-list.service';
import { PurchasesItemsAllocationsController } from './items/allocations/purchases-items-allocations.controller';
import { PurchasesAllocationsService } from './items/allocations/services/purchases-allocations.service';
import { PurchasesItemsReleaseController } from './items/release/purchases-items-release.controller';
import { PurchasesItemsReleaseService } from './items/release/services/purchases-items-release.service';
import { PurchasesItemsController } from './items/root/purchases-items.controller';
import { PurchasesItemsService } from './items/root/services/purchases-items.service';
import { PurchasesQuotationsController } from './quotations/purchases-quotations.controller';
import { PurchasesQuotationsService } from './quotations/services/purchases-quotations.service';
import { PurchasesRootController } from './root/purchases-root.controller';
import { PurchasesService } from './root/services/purchases-root.service';
import { PurchasesSettingsController } from './settings/purchases-settings.controller';
import { PurchasesSuppliersController } from './suppliers/purchases-suppliers.controller';
import { PurchasesSuppliersService } from './suppliers/services/purchases-suppliers.service';

@Module({
  imports: [
    ActivitiesDomainModule,
    PurchasingGroupsDomainModule,
    PurchasesDomainModule,
    PurchaseItemsDomainModule,
    PurchaseItemAllocationsDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    InboundDeliveriesDomainModule,
    GoodsReceiptsDomainModule,
    SupplierBillingDomainModule,
    InventoryItemSitesDomainModule,
    InventoryItemsDomainModule,
    SuppliersDomainModule,
    SupplierTermsDomainModule,
    SupplierItemsDomainModule,
    SupplierItemPricesDomainModule,
    SupplierQuotationsDomainModule,
    UomConversionsDomainModule,
    SitePurchasingSettingsDomainModule,
    SitePurchaseProgressModule,
    SitePurchaseOrderingModule,
    SiteInternalSupplyModule,
    SitePurchasingRulesModule,
  ],
  controllers: [
    PurchasesRootController,
    PurchasesItemsController,
    PurchasesItemsAllocationsController,
    PurchasesItemsReleaseController,
    PurchasesItemListController,
    PurchasesQuotationsController,
    PurchasesSuppliersController,
    PurchasesSettingsController,
  ],
  providers: [
    // Root
    PurchasesService,
    // Items: root, allocations and release
    PurchasesItemsService,
    PurchasesAllocationsService,
    PurchasesItemsReleaseService,
    // Item list across purchases
    PurchasesItemListService,
    // Quotations
    PurchasesQuotationsService,
    // Suppliers
    PurchasesSuppliersService,
  ],
  exports: [PurchasesService, PurchasesItemsService, PurchasesAllocationsService, PurchasesSuppliersService],
})
export class PoPurchasesModule {}
