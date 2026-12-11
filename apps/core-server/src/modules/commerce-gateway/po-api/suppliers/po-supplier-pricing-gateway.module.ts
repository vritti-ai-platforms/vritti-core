import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoSupplierItemsGatewayController } from './items/po-supplier-items-gateway.controller';
import { PoSupplierPricesGatewayController } from './prices/po-supplier-prices-gateway.controller';
import { PoSupplierQuotationsGatewayController } from './quotations/po-supplier-quotations-gateway.controller';
import { PoSupplierSourcingRulesGatewayController } from './sourcing-rules/po-supplier-sourcing-rules-gateway.controller';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [
    PoSupplierPricesGatewayController,
    PoSupplierItemsGatewayController,
    PoSupplierSourcingRulesGatewayController,
    PoSupplierQuotationsGatewayController,
  ],
})
export class PoSupplierPricingGatewayModule {}
