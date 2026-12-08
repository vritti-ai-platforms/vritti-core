import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { Module } from '@nestjs/common';
import { PoSupplierItemsController } from './items/po-supplier-items.controller';
import { PoSupplierItemsService } from './items/services/po-supplier-items.service';
import { PoSupplierPricesController } from './prices/po-supplier-prices.controller';
import { PoSupplierPricesService } from './prices/services/po-supplier-prices.service';
import { PoSupplierSiteItemsController } from './site-items/po-supplier-site-items.controller';
import { PoSupplierSiteItemsService } from './site-items/services/po-supplier-site-items.service';

@Module({
  imports: [SupplierItemPricesDomainModule, SupplierItemsDomainModule],
  controllers: [PoSupplierItemsController, PoSupplierPricesController, PoSupplierSiteItemsController],
  providers: [
    // Items
    PoSupplierItemsService,
    // Prices
    PoSupplierPricesService,
    // Site items
    PoSupplierSiteItemsService,
  ],
})
export class PoSupplierPricingModule {}
