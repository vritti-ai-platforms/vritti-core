import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { GoodsReceiptLinesDomainModule } from '@domain/goods-receipt-lines/goods-receipt-lines.module';
import { GoodsReceiptLotsDomainModule } from '@domain/goods-receipt-lots/goods-receipt-lots.module';
import { GoodsReceiptsDomainModule } from '@domain/goods-receipts/goods-receipts.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PurchaseItemAllocationsDomainModule } from '@domain/purchase-item-allocations/purchase-item-allocations.module';
import { PurchaseItemsDomainModule } from '@domain/purchase-items/purchase-items.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { PoPurchasesModule } from '@/modules/purchasing-org/purchases/purchases.module';
import { SiteGoodsReceiptsModule } from '@/modules/site/goods-receipts/goods-receipts.module';
import { SitePurchaseOrderingModule } from '@/modules/site/purchase-ordering/purchase-ordering.module';
import { SitePurchaseProgressModule } from '@/modules/site/purchase-progress/purchase-progress.module';
import { SiteSuppliersModule } from '@/modules/site/suppliers/suppliers.module';
import { PurchasesDirectReceiptsController } from './direct-receipts/purchases-direct-receipts.controller';
import { PurchasesDirectReceiptsService } from './direct-receipts/services/purchases-direct-receipts.service';
import { SitePurchasesItemsService } from './items/services/site-purchases-items.service';
import { SitePurchasesItemsController } from './items/site-purchases-items.controller';
import { PurchasesReceiveWithInvoicesController } from './receive-with-invoices/purchases-receive-with-invoices.controller';
import { PurchasesReceiveWithInvoicesService } from './receive-with-invoices/services/purchases-receive-with-invoices.service';
import { ReceiveWithInvoiceDocumentsService } from './receive-with-invoices/services/receive-with-invoice-documents.service';
import { SitePurchasesService } from './root/services/site-purchases-root.service';
import { SitePurchasesRootController } from './root/site-purchases-root.controller';
import { PurchasesSupplierBillingController } from './supplier-billing/purchases-supplier-billing.controller';
import { PurchasesSupplierBillingService } from './supplier-billing/services/purchases-supplier-billing.service';
import { SitePurchasesSuppliersService } from './suppliers/services/site-purchases-suppliers.service';
import { SitePurchasesSuppliersController } from './suppliers/site-purchases-suppliers.controller';

@Module({
  imports: [
    ActivitiesDomainModule,
    PurchasesDomainModule,
    PurchaseItemsDomainModule,
    PurchaseItemAllocationsDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    InboundDeliveriesDomainModule,
    GoodsReceiptsDomainModule,
    GoodsReceiptLotsDomainModule,
    GoodsReceiptLinesDomainModule,
    SupplierBillingDomainModule,
    InventoryItemSitesDomainModule,
    LocationsDomainModule,
    PaymentTermsDomainModule,
    PaymentTermRulesDomainModule,
    SupplierTermsDomainModule,
    UomConversionsDomainModule,
    SitePurchaseProgressModule,
    SitePurchaseOrderingModule,
    SiteGoodsReceiptsModule,
    SiteSuppliersModule,
    PoPurchasesModule,
  ],
  controllers: [
    SitePurchasesRootController,
    SitePurchasesItemsController,
    SitePurchasesSuppliersController,
    PurchasesDirectReceiptsController,
    PurchasesSupplierBillingController,
    PurchasesReceiveWithInvoicesController,
  ],
  providers: [
    // Root
    SitePurchasesService,
    // Items
    SitePurchasesItemsService,
    // Suppliers
    SitePurchasesSuppliersService,
    // Direct receipts
    PurchasesDirectReceiptsService,
    // Supplier invoices
    PurchasesSupplierBillingService,
    // Receive with Invoice
    PurchasesReceiveWithInvoicesService,
    ReceiveWithInvoiceDocumentsService,
  ],
  exports: [PurchasesDirectReceiptsService, PurchasesSupplierBillingService, PurchasesReceiveWithInvoicesService],
})
export class SitePurchasesModule {}
