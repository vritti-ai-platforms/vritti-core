import { GoodsReceiptLinesDomainModule } from '@domain/goods-receipt-lines/goods-receipt-lines.module';
import { GoodsReceiptLotsDomainModule } from '@domain/goods-receipt-lots/goods-receipt-lots.module';
import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PurchaseItemAllocationsDomainModule } from '@domain/purchase-item-allocations/purchase-item-allocations.module';
import { PurchaseItemsDomainModule } from '@domain/purchase-items/purchase-items.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { SitePurchasingSettingsDomainModule } from '@domain/site-purchasing-settings/site-purchasing-settings.module';
import { SupplierEnrollmentsDomainModule } from '@domain/supplier-enrollments/supplier-enrollments.module';
import { SupplierInvoicesDomainModule } from '@domain/supplier-invoices/supplier-invoices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteGoodsReceiptsModule } from '@/modules/site/goods-receipts/goods-receipts.module';
import { SitePurchaseOrderingModule } from '@/modules/site/purchase-ordering/purchase-ordering.module';
import { SitePurchaseProgressModule } from '@/modules/site/purchase-progress/purchase-progress.module';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { SiteSuppliersModule } from '@/modules/site/suppliers/suppliers.module';
import { PurchasesDirectReceiptsController } from './direct-receipts/purchases-direct-receipts.controller';
import { PurchasesDirectReceiptsService } from './direct-receipts/services/purchases-direct-receipts.service';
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
import { PurchasesReceiveWithInvoicesController } from './receive-with-invoices/purchases-receive-with-invoices.controller';
import { PurchasesReceiveWithInvoicesService } from './receive-with-invoices/services/purchases-receive-with-invoices.service';
import { ReceiveWithInvoiceDocumentsService } from './receive-with-invoices/services/receive-with-invoice-documents.service';
import { PurchasesRootController } from './root/purchases-root.controller';
import { PurchasesService } from './root/services/purchases-root.service';
import { PurchasesSettingsController } from './settings/purchases-settings.controller';
import { PurchasesSupplierInvoicesController } from './supplier-invoices/purchases-supplier-invoices.controller';
import { PurchasesSupplierInvoicesService } from './supplier-invoices/services/purchases-supplier-invoices.service';
import { PurchasesSuppliersController } from './suppliers/purchases-suppliers.controller';
import { PurchasesSuppliersService } from './suppliers/services/purchases-suppliers.service';

@Module({
  imports: [
    PurchasesDomainModule,
    PurchaseItemsDomainModule,
    PurchaseItemAllocationsDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    InboundDeliveriesDomainModule,
    GoodsReceiptsDomainModule,
    GoodsReceiptLotsDomainModule,
    GoodsReceiptLinesDomainModule,
    SupplierInvoicesDomainModule,
    InventoryItemSitesDomainModule,
    InventoryItemsDomainModule,
    LocationsDomainModule,
    PaymentTermsDomainModule,
    PaymentTermRulesDomainModule,
    SuppliersDomainModule,
    SupplierEnrollmentsDomainModule,
    SupplierItemsDomainModule,
    SupplierQuotationsDomainModule,
    UomConversionsDomainModule,
    SitePurchaseProgressModule,
    SitePurchaseOrderingModule,
    SitePurchasingRulesModule,
    SitePurchasingSettingsDomainModule,
    SiteGoodsReceiptsModule,
    SiteSuppliersModule,
  ],
  controllers: [
    PurchasesRootController,
    PurchasesItemsController,
    PurchasesItemsAllocationsController,
    PurchasesItemsReleaseController,
    PurchasesItemListController,
    PurchasesQuotationsController,
    PurchasesSuppliersController,
    PurchasesDirectReceiptsController,
    PurchasesSupplierInvoicesController,
    PurchasesReceiveWithInvoicesController,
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
    // Direct receipts
    PurchasesDirectReceiptsService,
    // Supplier invoices
    PurchasesSupplierInvoicesService,
    // Receive with Invoice
    PurchasesReceiveWithInvoicesService,
    ReceiveWithInvoiceDocumentsService,
  ],
  exports: [
    PurchasesService,
    PurchasesItemsService,
    PurchasesAllocationsService,
    PurchasesItemsReleaseService,
    PurchasesItemListService,
    PurchasesQuotationsService,
    PurchasesSuppliersService,
    PurchasesDirectReceiptsService,
    PurchasesSupplierInvoicesService,
    PurchasesReceiveWithInvoicesService,
  ],
})
export class SitePurchasesModule {}
