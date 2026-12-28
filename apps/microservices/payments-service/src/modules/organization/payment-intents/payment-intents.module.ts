import { GatewayConfigsDomainModule } from '@domain/gateway-configs/gateway-configs.module';
import { GatewaysDomainModule } from '@domain/gateways/gateways.module';
import { PaymentAllocationsDomainModule } from '@domain/payment-allocations/payment-allocations.module';
import { PaymentEventsDomainModule } from '@domain/payment-events/payment-events.module';
import { PaymentIntentsDomainModule } from '@domain/payment-intents/payment-intents.module';
import { PaymentPartRefundsDomainModule } from '@domain/payment-part-refunds/payment-part-refunds.module';
import { PayoutChannelBankAccountsDomainModule } from '@domain/payout-channel-bank-accounts/payout-channel-bank-accounts.module';
import { Module } from '@nestjs/common';
import { PaymentIntentsEventsService } from './events/services/payment-intents-events.service';
import { WebhookCheckConsumer } from './events/webhook-check.consumer';
import { PaymentIntentsRefundsController } from './refunds/payment-intents-refunds.controller';
import { PaymentIntentsPartRefundsService } from './refunds/services/payment-intents-part-refunds.service';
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
    PaymentPartRefundsDomainModule,
  ],
  controllers: [PaymentIntentsRootController, PaymentIntentsRefundsController],
  providers: [
    // Root
    PaymentIntentsRootService,
    // Refunds
    PaymentIntentsRefundsService,
    PaymentIntentsPartRefundsService,
    // Events
    PaymentIntentsEventsService,
    WebhookCheckConsumer,
  ],
  exports: [
    PaymentIntentsRootService,
    PaymentIntentsRefundsService,
    PaymentIntentsPartRefundsService,
    PaymentIntentsEventsService,
  ],
})
export class OrgPaymentIntentsModule {}
