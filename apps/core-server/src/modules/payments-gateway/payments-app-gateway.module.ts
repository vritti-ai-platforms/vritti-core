import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from '@/modules/commerce-gateway/commerce-gateway-services.module';
import { CheckoutsAppResolver } from './checkouts/checkouts.app.resolver';
import { PaymentIntentsAppResolver } from './intents/payment-intents.app.resolver';
import { PaymentsGatewayServicesModule } from './payments-gateway-services.module';

// The external-app GraphQL surface for payments — resolver-free imports only, so the app schema stays its own
@Module({
  imports: [PaymentsGatewayServicesModule, CommerceGatewayServicesModule],
  providers: [CheckoutsAppResolver, PaymentIntentsAppResolver],
})
export class PaymentsAppGatewayModule {}
