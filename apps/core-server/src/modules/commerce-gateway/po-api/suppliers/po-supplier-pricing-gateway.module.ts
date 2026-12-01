import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '../../commerce-gateway-services.module';
import { PoSupplierPricesGatewayController } from './prices/po-supplier-prices-gateway.controller';
import { PoSupplierQuotationsGatewayController } from './quotations/po-supplier-quotations-gateway.controller';
import { PoSupplierSiteItemsGatewayController } from './site-items/po-supplier-site-items-gateway.controller';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [
    PoSupplierPricesGatewayController,
    PoSupplierQuotationsGatewayController,
    PoSupplierSiteItemsGatewayController,
  ],
})
export class PoSupplierPricingGatewayModule {}
