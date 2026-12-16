import { AppDomainModule } from '@domain/app/app.module';
import { Module } from '@nestjs/common';
import { PaymentGatewaysGatewayService } from './gateways/services/payment-gateways-gateway.service';
import { PaymentIntentsGatewayService } from './intents/services/payment-intents-gateway.service';

const services = [PaymentGatewaysGatewayService, PaymentIntentsGatewayService];

// Payments gateway services, and nothing else — the same split as CommunicationsGatewayServicesModule.
@Module({
  imports: [AppDomainModule],
  providers: services,
  exports: services,
})
export class PaymentsGatewayServicesModule {}
