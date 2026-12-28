import { InventoryItemMrpsDomainModule } from '@domain/inventory-item-mrps/inventory-item-mrps.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { PurchasingOrgSupplierSettingsDomainModule } from '@domain/purchasing-org-supplier-settings/purchasing-org-supplier-settings.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { PoQuotationsController } from './po-quotations.controller';
import { PoQuotationsService } from './services/po-quotations.service';

@Module({
  imports: [
    SupplierQuotationsDomainModule,
    SupplierItemPricesDomainModule,
    SupplierItemsDomainModule,
    InventoryItemsDomainModule,
    InventoryItemMrpsDomainModule,
    PurchasingOrgSupplierSettingsDomainModule,
    UomConversionsDomainModule,
  ],
  controllers: [PoQuotationsController],
  providers: [PoQuotationsService],
})
export class PoQuotationsModule {}
