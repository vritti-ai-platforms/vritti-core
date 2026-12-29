import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteImportLandingModule } from '@/modules/site/import-landing/import-landing.module';
import { SitePurchaseProgressModule } from '@/modules/site/purchase-progress/purchase-progress.module';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { SupplierBillingLinesService } from './billing/lines/services/supplier-billing-lines.service';
import { SupplierBillingService } from './billing/root/services/supplier-billing.service';
import { SupplierBillingRecostingService } from './billing/root/services/supplier-billing-recosting.service';
import { SelfBillingService } from './billing/self-billing/services/self-billing.service';
import { SiteSupplierSelectService } from './select/services/site-supplier-select.service';
import { SiteSupplierSelectController } from './select/site-supplier-select.controller';

@Module({
  imports: [
    SuppliersDomainModule,
    SupplierTermsDomainModule,
    SupplierLeEnrollmentsDomainModule,
    SupplierItemsDomainModule,
    SupplierItemPricesDomainModule,
    SupplierQuotationsDomainModule,
    SupplierBillingDomainModule,
    PaymentTermsDomainModule,
    PaymentTermRulesDomainModule,
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemSitesDomainModule,
    PurchasesDomainModule,
    UomConversionsDomainModule,
    SitePurchasingRulesModule,
    SitePurchaseProgressModule,
    SiteImportLandingModule,
  ],
  controllers: [SiteSupplierSelectController],
  providers: [
    SelfBillingService,
    SiteSupplierSelectService,
    // Invoices
    SupplierBillingService,
    SupplierBillingRecostingService,
    // Invoice lines
    SupplierBillingLinesService,
  ],
  exports: [SupplierBillingService, SupplierBillingLinesService, SelfBillingService],
})
export class SiteSuppliersModule {}
