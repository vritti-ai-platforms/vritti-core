import { SupplierDeliveryCostsDomainModule } from '@domain/supplier-delivery-costs/supplier-delivery-costs.module';
import { SupplierItemPricesDomainModule } from '@domain/supplier-item-prices/supplier-item-prices.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { PoSupplierDeliveryCostsController } from './delivery-costs/po-supplier-delivery-costs.controller';
import { PoSupplierDeliveryCostsService } from './delivery-costs/services/po-supplier-delivery-costs.service';
import { PoSupplierItemsController } from './items/po-supplier-items.controller';
import { PoSupplierItemsService } from './items/services/po-supplier-items.service';
import { PoSupplierPricesController } from './prices/po-supplier-prices.controller';
import { PoSupplierPricesService } from './prices/services/po-supplier-prices.service';
import { PoSupplierSourcingRulesController } from './sourcing-rules/po-supplier-sourcing-rules.controller';
import { PoSupplierSourcingRulesService } from './sourcing-rules/services/po-supplier-sourcing-rules.service';

@Module({
  imports: [
    SupplierDeliveryCostsDomainModule,
    SupplierItemPricesDomainModule,
    SupplierItemsDomainModule,
    UomConversionsDomainModule,
  ],
  controllers: [
    PoSupplierPricesController,
    PoSupplierItemsController,
    PoSupplierSourcingRulesController,
    PoSupplierDeliveryCostsController,
  ],
  providers: [
    // Purchasing data
    PoSupplierItemsService,
    // Prices
    PoSupplierPricesService,
    // Sourcing rules
    PoSupplierSourcingRulesService,
    // Delivery costs
    PoSupplierDeliveryCostsService,
  ],
})
export class PoSupplierPricingModule {}
