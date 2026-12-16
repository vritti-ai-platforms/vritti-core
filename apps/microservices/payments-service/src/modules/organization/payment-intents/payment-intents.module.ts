import { GatewayConfigsDomainModule } from '@domain/gateway-configs/gateway-configs.module';
import { GatewaysDomainModule } from '@domain/gateways/gateways.module';
import { PaymentAllocationsDomainModule } from '@domain/payment-allocations/payment-allocations.module';
import { PaymentEventsDomainModule } from '@domain/payment-events/payment-events.module';
import { PaymentIntentsDomainModule } from '@domain/payment-intents/payment-intents.module';
import { PayoutChannelBankAccountsDomainModule } from '@domain/payout-channel-bank-accounts/payout-channel-bank-accounts.module';
import { Module } from '@nestjs/common';
import { PaymentIntentsEventsService } from './events/services/payment-intents-events.service';
import { WebhookCheckConsumer } from './events/webhook-check.consumer';
import { PaymentIntentsRefundsController } from './refunds/payment-intents-refunds.controller';
import { PaymentIntentsRefundsService } from './refunds/services/payment-intents-refunds.service';
import { PaymentIntentsRootController } from './root/payment-intents-root.controller';
import { PaymentIntentsRootService } from './root/services/payment-intents-root.service';

@Module({
  imports: [
    GatewaysDomainModule,
    GatewayConfigsDomainModule,
    PayoutChannelBankAccountsDomainModule,
    PaymentIntentsDomainModule,
    PaymentAllocationsDomainModule,
    PaymentEventsDomainModule,
  ],
  controllers: [PaymentIntentsRootController, PaymentIntentsRefundsController],
  providers: [
    // Root
    PaymentIntentsRootService,
    // Refunds
    PaymentIntentsRefundsService,
    // Events
    PaymentIntentsEventsService,
    WebhookCheckConsumer,
  ],
  exports: [PaymentIntentsRootService, PaymentIntentsRefundsService, PaymentIntentsEventsService],
})
export class OrgPaymentIntentsModule {}
