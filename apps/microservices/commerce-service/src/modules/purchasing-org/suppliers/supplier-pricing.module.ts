import { InventoryItemMrpsDomainModule } from '@domain/inventory-item-mrps/inventory-item-mrps.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { Module } from '@nestjs/common';
import { PoSupplierItemsController } from './items/po-supplier-items.controller';
import { PoSupplierItemsService } from './items/services/po-supplier-items.service';
import { PoSupplierPricesController } from './prices/po-supplier-prices.controller';
import { PoSupplierPricesService } from './prices/services/po-supplier-prices.service';
import { PoSupplierQuotationsController } from './quotations/po-supplier-quotations.controller';
import { PoSupplierQuotationsService } from './quotations/services/po-supplier-quotations.service';
import { PoSupplierSiteItemsController } from './site-items/po-supplier-site-items.controller';
import { PoSupplierSiteItemsService } from './site-items/services/po-supplier-site-items.service';

@Module({
  imports: [
    SupplierItemPricesDomainModule,
    SupplierQuotationsDomainModule,
    SupplierItemsDomainModule,
    InventoryItemsDomainModule,
    InventoryItemMrpsDomainModule,
  ],
  controllers: [
    PoSupplierItemsController,
    PoSupplierPricesController,
    PoSupplierQuotationsController,
    PoSupplierSiteItemsController,
  ],
  providers: [
    // Items
    PoSupplierItemsService,
    // Prices
    PoSupplierPricesService,
    // Quotations
    PoSupplierQuotationsService,
    // Site items
    PoSupplierSiteItemsService,
  ],
})
export class PoSupplierPricingModule {}
