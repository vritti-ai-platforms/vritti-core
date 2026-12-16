import { Module } from '@nestjs/common';
import { PoPurchaseOrdersGatewayModule } from './purchase-orders/po-purchase-orders-gateway.module';
import { PoPurchasesGatewayModule } from './purchases/po-purchases-gateway.module';
import { PoQuotationsGatewayModule } from './quotations/po-quotations-gateway.module';
import { PoStockTransfersGatewayModule } from './stock-transfers/po-stock-transfers-gateway.module';
import { PoSupplierPricingGatewayModule } from './suppliers/po-supplier-pricing-gateway.module';
import { PoSuppliersGatewayModule } from './suppliers/po-suppliers-gateway.module';

// The purchasing-organization workspace's commerce endpoints, one module per feature
@Module({
  imports: [
    PoSuppliersGatewayModule,
    PoSupplierPricingGatewayModule,
    PoPurchasesGatewayModule,
    PoPurchaseOrdersGatewayModule,
    PoQuotationsGatewayModule,
    PoStockTransfersGatewayModule,
  ],
})
export class PoApiModule {}
