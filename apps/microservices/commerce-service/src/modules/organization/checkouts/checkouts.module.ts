import { CartsDomainModule } from '@domain/carts/carts.module';
import { CheckoutsDomainModule } from '@domain/checkouts/checkouts.module';
import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { PartyAddressesDomainModule } from '@domain/party-addresses/party-addresses.module';
import { Module } from '@nestjs/common';
import { SoStorefrontModule } from '../../sales-org/storefront/storefront.module';
import { CheckoutsController } from './checkouts.controller';
import { CheckoutPaymentConsumer } from './payments/checkout-payment.consumer';
import { CheckoutPaymentsService } from './payments/services/checkout-payments.service';
import { CheckoutCartService } from './services/checkout-cart.service';
import { CheckoutDeliveryService } from './services/checkout-delivery.service';
import { CheckoutJobsService } from './services/checkout-jobs.service';
import { CheckoutsService } from './services/checkouts.service';

@Module({
  imports: [
    CheckoutsDomainModule,
    CartsDomainModule,
    PartyAddressesDomainModule,
    SoStorefrontModule,
    ExchangeRatesDomainModule,
  ],
  controllers: [CheckoutsController],
  providers: [
    CheckoutsService,
    CheckoutCartService,
    CheckoutDeliveryService,
    CheckoutJobsService,
    // Payments
    CheckoutPaymentsService,
    CheckoutPaymentConsumer,
  ],
})
export class OrgCheckoutsModule {}
