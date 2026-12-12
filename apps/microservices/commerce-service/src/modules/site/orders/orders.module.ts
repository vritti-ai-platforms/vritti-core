import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { OfferingBomDomainModule } from '@domain/offering-bom/offering-bom.module';
import { OrderAllocationsDomainModule } from '@domain/order-allocations/order-allocations.module';
import { OrderPackagesDomainModule } from '@domain/order-packages/order-packages.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { StockAdjustmentLineItemsDomainModule } from '@domain/stock-adjustment-line-items/stock-adjustment-line-items.module';
import { StockAdjustmentLinesDomainModule } from '@domain/stock-adjustment-lines/stock-adjustment-lines.module';
import { StockAdjustmentsDomainModule } from '@domain/stock-adjustments/stock-adjustments.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteStockAdjustmentsModule } from '../stock-adjustments/stock-adjustments.module';
import { OrdersPackingController } from './packing/orders-packing.controller';
import { OrdersDamageService } from './packing/services/orders-damage.service';
import { OrdersPackagesService } from './packing/services/orders-packages.service';
import { OrdersPackingService } from './packing/services/orders-packing.service';
import { OrdersStockService } from './packing/services/orders-stock.service';
import { OrdersRootController } from './root/orders-root.controller';

@Module({
  imports: [
    OrdersDomainModule,
    OfferingBomDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemsDomainModule,
    OrderAllocationsDomainModule,
    OrderPackagesDomainModule,
    UomConversionsDomainModule,
    StockAdjustmentsDomainModule,
    StockAdjustmentLinesDomainModule,
    StockAdjustmentLineItemsDomainModule,
    SiteStockAdjustmentsModule,
  ],
  controllers: [OrdersRootController, OrdersPackingController],
  providers: [OrdersPackingService, OrdersStockService, OrdersDamageService, OrdersPackagesService],
})
export class SiteOrdersModule {}
