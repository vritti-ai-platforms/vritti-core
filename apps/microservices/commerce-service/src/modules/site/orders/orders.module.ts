import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { OrderAllocationsDomainModule } from '@domain/order-allocations/order-allocations.module';
import { OrderDeliveriesDomainModule } from '@domain/order-deliveries/order-deliveries.module';
import { OrderManualPaymentsDomainModule } from '@domain/order-manual-payments/order-manual-payments.module';
import { OrderPackagesDomainModule } from '@domain/order-packages/order-packages.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyAddressesDomainModule } from '@domain/party-addresses/party-addresses.module';
import { PartyCommunicationsDomainModule } from '@domain/party-communications/party-communications.module';
import { StockAdjustmentLineItemsDomainModule } from '@domain/stock-adjustment-line-items/stock-adjustment-line-items.module';
import { StockAdjustmentLinesDomainModule } from '@domain/stock-adjustment-lines/stock-adjustment-lines.module';
import { StockAdjustmentsDomainModule } from '@domain/stock-adjustments/stock-adjustments.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteInternalSupplyModule } from '@/modules/site/internal-supply/internal-supply.module';
import { SiteStockAdjustmentsModule } from '../stock-adjustments/stock-adjustments.module';
import { OrdersDeliveriesController } from './deliveries/orders-deliveries.controller';
import { OrderHandOversService } from './deliveries/services/order-hand-overs.service';
import { ShopBillingService } from './deliveries/services/shop-billing.service';
import { OrdersItemsController } from './items/orders-items.controller';
import { OrdersPackingController } from './packing/orders-packing.controller';
import { OrdersDamageService } from './packing/services/orders-damage.service';
import { OrdersPackagesService } from './packing/services/orders-packages.service';
import { OrdersPackingService } from './packing/services/orders-packing.service';
import { OrdersStockService } from './packing/services/orders-stock.service';
import { OrdersPaymentIntentsController } from './payment-intents/orders-payment-intents.controller';
import { OrdersPaymentIntentsService } from './payment-intents/services/orders-payment-intents.service';
import { OrdersPaymentsController } from './payments/orders-payments.controller';
import { OrdersPaymentsService } from './payments/services/orders-payments.service';
import { OrdersRootController } from './root/orders-root.controller';
import { OrdersRootService } from './root/services/orders-root.service';
import { OrdersShipmentsController } from './shipments/orders-shipments.controller';
import { OrdersShipmentsService } from './shipments/services/orders-shipments.service';
import { ShipmentStatusConsumer } from './shipments/shipment-status.consumer';
import { OrdersShippingController } from './shipping/orders-shipping.controller';
import { OrdersShippingService } from './shipping/services/orders-shipping.service';

@Module({
  imports: [
    OrdersDomainModule,
    CustomerBillingDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemsDomainModule,
    OrderAllocationsDomainModule,
    OrderDeliveriesDomainModule,
    SiteInternalSupplyModule,
    OrderManualPaymentsDomainModule,
    OrderPackagesDomainModule,
    PartiesDomainModule,
    PartyAddressesDomainModule,
    PartyCommunicationsDomainModule,
    UomConversionsDomainModule,
    StockAdjustmentsDomainModule,
    StockAdjustmentLinesDomainModule,
    StockAdjustmentLineItemsDomainModule,
    SiteStockAdjustmentsModule,
  ],
  controllers: [
    OrdersRootController,
    OrdersItemsController,
    OrdersPackingController,
    OrdersPaymentsController,
    OrdersPaymentIntentsController,
    OrdersShippingController,
    OrdersShipmentsController,
    OrdersDeliveriesController,
  ],
  providers: [
    // Root
    OrdersRootService,
    // Packing
    OrdersPackingService,
    OrdersStockService,
    OrderHandOversService,
    ShopBillingService,
    OrdersDamageService,
    OrdersPackagesService,
    // Payments
    OrdersPaymentsService,
    // Payment intents
    OrdersPaymentIntentsService,
    // Shipping
    OrdersShippingService,
    // Shipments
    OrdersShipmentsService,
    ShipmentStatusConsumer,
  ],
})
export class SiteOrdersModule {}
