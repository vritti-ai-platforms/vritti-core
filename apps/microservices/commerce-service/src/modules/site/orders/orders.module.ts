import { OrderManualPaymentsDomainModule } from '@domain/order-manual-payments/order-manual-payments.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { OutboundDeliveriesDomainModule } from '@domain/outbound-deliveries/outbound-deliveries.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyAddressesDomainModule } from '@domain/party-addresses/party-addresses.module';
import { PartyCommunicationsDomainModule } from '@domain/party-communications/party-communications.module';
import { Module } from '@nestjs/common';
import { SiteOutboundDeliveriesModule } from '@/modules/site/outbound-deliveries/outbound-deliveries.module';
import { OrdersItemsController } from './items/orders-items.controller';
import { OrdersOutboundDeliveriesController } from './outbound-deliveries/orders-outbound-deliveries.controller';
import { OrderOutboundDeliveriesService } from './outbound-deliveries/services/order-outbound-deliveries.service';
import { OrdersPaymentIntentsController } from './payment-intents/orders-payment-intents.controller';
import { OrdersPaymentIntentsService } from './payment-intents/services/orders-payment-intents.service';
import { OrdersPaymentsController } from './payments/orders-payments.controller';
import { OrdersPaymentsService } from './payments/services/orders-payments.service';
import { OrdersRootController } from './root/orders-root.controller';
import { OrdersRootService } from './root/services/orders-root.service';

@Module({
  imports: [
    OrdersDomainModule,
    OutboundDeliveriesDomainModule,
    OrderManualPaymentsDomainModule,
    PartiesDomainModule,
    PartyAddressesDomainModule,
    PartyCommunicationsDomainModule,
    SiteOutboundDeliveriesModule,
  ],
  controllers: [
    OrdersRootController,
    OrdersItemsController,
    OrdersPaymentsController,
    OrdersPaymentIntentsController,
    OrdersOutboundDeliveriesController,
  ],
  providers: [
    // Root
    OrdersRootService,
    OrderOutboundDeliveriesService,
    // Payments
    OrdersPaymentsService,
    // Payment intents
    OrdersPaymentIntentsService,
  ],
})
export class SiteOrdersModule {}
