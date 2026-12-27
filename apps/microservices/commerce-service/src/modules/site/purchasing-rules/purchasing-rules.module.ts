import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { PurchaseItemsDomainModule } from '@domain/purchase-items/purchase-items.module';
import { PurchasingOrgSupplierSettingsDomainModule } from '@domain/purchasing-org-supplier-settings/purchasing-org-supplier-settings.module';
import { SitePurchasingSettingsDomainModule } from '@domain/site-purchasing-settings/site-purchasing-settings.module';
import { SupplierDeliveryCostsDomainModule } from '@domain/supplier-delivery-costs/supplier-delivery-costs.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { Module } from '@nestjs/common';
import { PurchasingRulesService } from './services/purchasing-rules.service';
import { SupplierPickerPricesService } from './services/supplier-picker-prices.service';

@Module({
  imports: [
    SitePurchasingSettingsDomainModule,
    InventoryItemSitesDomainModule,
    SupplierItemsDomainModule,
    SupplierItemPricesDomainModule,
    ExchangeRatesDomainModule,
    SupplierDeliveryCostsDomainModule,
    PurchaseItemsDomainModule,
    PurchasingOrgSupplierSettingsDomainModule,
  ],
  providers: [PurchasingRulesService, SupplierPickerPricesService],
  exports: [PurchasingRulesService, SupplierPickerPricesService],
})
export class SitePurchasingRulesModule {}
