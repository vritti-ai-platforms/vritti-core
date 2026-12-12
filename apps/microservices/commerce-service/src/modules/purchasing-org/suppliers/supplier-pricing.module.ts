import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { PoSupplierItemsController } from './items/po-supplier-items.controller';
import { PoSupplierItemsService } from './items/services/po-supplier-items.service';
import { PoSupplierPricesController } from './prices/po-supplier-prices.controller';
import { PoSupplierPricesService } from './prices/services/po-supplier-prices.service';
import { PoSupplierSourcingRulesController } from './sourcing-rules/po-supplier-sourcing-rules.controller';
import { PoSupplierSourcingRulesService } from './sourcing-rules/services/po-supplier-sourcing-rules.service';

@Module({
  imports: [SupplierItemPricesDomainModule, SupplierItemsDomainModule, UomConversionsDomainModule],
  controllers: [PoSupplierPricesController, PoSupplierItemsController, PoSupplierSourcingRulesController],
  providers: [
    // Purchasing data
    PoSupplierItemsService,
    // Prices
    PoSupplierPricesService,
    // Sourcing rules
    PoSupplierSourcingRulesService,
  ],
})
export class PoSupplierPricingModule {}
