import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { DeliveryAllocationsDomainModule } from '@domain/delivery-allocations/delivery-allocations.module';
import { DeliveryPackagesDomainModule } from '@domain/delivery-packages/delivery-packages.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { OutboundDeliveriesDomainModule } from '@domain/outbound-deliveries/outbound-deliveries.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { StockAdjustmentLineItemsDomainModule } from '@domain/stock-adjustment-line-items/stock-adjustment-line-items.module';
import { StockAdjustmentLinesDomainModule } from '@domain/stock-adjustment-lines/stock-adjustment-lines.module';
import { StockAdjustmentsDomainModule } from '@domain/stock-adjustments/stock-adjustments.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteInternalSupplyModule } from '@/modules/site/internal-supply/internal-supply.module';
import { SiteStockAdjustmentsModule } from '../stock-adjustments/stock-adjustments.module';
import { OrderDifferenceRefundsService } from './goods-issue/services/order-difference-refunds.service';
import { OutboundDeliveryGoodsIssueService } from './goods-issue/services/outbound-delivery-goods-issue.service';
import { ShopBillingService } from './goods-issue/services/shop-billing.service';
import { OutboundDeliveriesPackingController } from './packing/outbound-deliveries-packing.controller';
import { OutboundDeliveriesDamageService } from './packing/services/outbound-deliveries-damage.service';
import { OutboundDeliveriesPackagesService } from './packing/services/outbound-deliveries-packages.service';
import { OutboundDeliveriesPackingService } from './packing/services/outbound-deliveries-packing.service';
import { OutboundDeliveriesStockService } from './packing/services/outbound-deliveries-stock.service';
import { OutboundDeliveriesRootController } from './root/outbound-deliveries-root.controller';
import { OutboundDeliveriesShipmentsController } from './shipments/outbound-deliveries-shipments.controller';
import { OutboundDeliveriesShipmentsService } from './shipments/services/outbound-deliveries-shipments.service';
import { ShipmentStatusConsumer } from './shipments/shipment-status.consumer';
import { OutboundDeliveriesShippingController } from './shipping/outbound-deliveries-shipping.controller';
import { OutboundDeliveriesShippingService } from './shipping/services/outbound-deliveries-shipping.service';

@Module({
  imports: [
    OutboundDeliveriesDomainModule,
    DeliveryAllocationsDomainModule,
    DeliveryPackagesDomainModule,
    OrdersDomainModule,
    CustomerBillingDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemsDomainModule,
    PartiesDomainModule,
    UomConversionsDomainModule,
    StockAdjustmentsDomainModule,
    StockAdjustmentLinesDomainModule,
    StockAdjustmentLineItemsDomainModule,
    SiteStockAdjustmentsModule,
    SiteInternalSupplyModule,
  ],
  controllers: [
    OutboundDeliveriesRootController,
    OutboundDeliveriesPackingController,
    OutboundDeliveriesShippingController,
    OutboundDeliveriesShipmentsController,
  ],
  providers: [
    // Packing
    OutboundDeliveriesPackingService,
    OutboundDeliveriesStockService,
    OutboundDeliveriesDamageService,
    OutboundDeliveriesPackagesService,
    // Goods issue
    OutboundDeliveryGoodsIssueService,
    ShopBillingService,
    OrderDifferenceRefundsService,
    // Shipping
    OutboundDeliveriesShippingService,
    // Shipments
    OutboundDeliveriesShipmentsService,
    ShipmentStatusConsumer,
  ],
  exports: [OutboundDeliveriesStockService, OrderDifferenceRefundsService],
})
export class SiteOutboundDeliveriesModule {}
