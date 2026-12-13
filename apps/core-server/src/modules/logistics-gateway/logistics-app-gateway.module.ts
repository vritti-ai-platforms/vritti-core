import { Module } from '@nestjs/common';
import { DeliveryCheckAppResolver } from './delivery-check/delivery-check.app.resolver';
import { LogisticsGatewayServicesModule } from './logistics-gateway-services.module';

// The external-app GraphQL surface for logistics — resolver-free imports only, so the app schema stays its own
@Module({
  imports: [LogisticsGatewayServicesModule],
  providers: [DeliveryCheckAppResolver],
})
export class LogisticsAppGatewayModule {}
