import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierEnrollmentsDomainModule } from '@domain/supplier-enrollments/supplier-enrollments.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { LeSuppliersModule } from '@/modules/legal-entity/suppliers/suppliers.module';
import { SitePurchaseProgressModule } from '@/modules/site/purchase-progress/purchase-progress.module';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { SiteSupplierBillingHoldsController } from './billing/holds/site-supplier-billing-holds.controller';
import { SupplierBillingLinesService } from './billing/lines/services/supplier-billing-lines.service';
import { SiteSupplierBillingLinesController } from './billing/lines/site-supplier-billing-lines.controller';
import { SupplierBillingService } from './billing/root/services/supplier-billing.service';
import { SupplierBillingRecostingService } from './billing/root/services/supplier-billing-recosting.service';
import { SiteSupplierBillingController } from './billing/root/site-supplier-billing.controller';
import { SelfBillingService } from './billing/self-billing/services/self-billing.service';
import { SiteSupplierQuotationsService } from './quotations/services/site-supplier-quotations.service';
import { SiteSupplierQuotationsController } from './quotations/site-supplier-quotations.controller';
import { SiteSuppliersService } from './root/services/site-suppliers.service';
import { SiteSuppliersController } from './root/site-suppliers.controller';
import { SiteSupplierSiteItemPricesService } from './site-items/prices/services/site-supplier-site-item-prices.service';
import { SiteSupplierSiteItemPricesController } from './site-items/prices/site-supplier-site-item-prices.controller';
import { SiteSupplierSiteItemsController } from './site-items/root/site-supplier-site-items.controller';

@Module({
  imports: [
    SuppliersDomainModule,
    SupplierEnrollmentsDomainModule,
    SupplierItemsDomainModule,
    SupplierItemPricesDomainModule,
    SupplierQuotationsDomainModule,
    SupplierBillingDomainModule,
    PaymentTermsDomainModule,
    PaymentTermRulesDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    InventoryItemQuantsDomainModule,
    PurchasesDomainModule,
    UomConversionsDomainModule,
    SitePurchasingRulesModule,
    SitePurchaseProgressModule,
    LeSuppliersModule,
  ],
  controllers: [
    SiteSuppliersController,
    SiteSupplierSiteItemsController,
    SiteSupplierSiteItemPricesController,
    SiteSupplierQuotationsController,
    SiteSupplierBillingController,
    SiteSupplierBillingLinesController,
    SiteSupplierBillingHoldsController,
  ],
  providers: [
    SelfBillingService,
    // Root
    SiteSuppliersService,
    // Site item prices
    SiteSupplierSiteItemPricesService,
    // Quotations
    SiteSupplierQuotationsService,
    // Invoices
    SupplierBillingService,
    SupplierBillingRecostingService,
    // Invoice lines
    SupplierBillingLinesService,
  ],
  exports: [SupplierBillingService, SupplierBillingLinesService, SelfBillingService],
})
export class SiteSuppliersModule {}
