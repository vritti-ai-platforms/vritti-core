import { LogisticsProviderAccountDomainModule } from '@domain/logistics-provider-account/logistics-provider-account.module';
import { Module } from '@nestjs/common';
import { LogisticsProvidersGatewayService } from './providers/services/logistics-providers-gateway.service';

const services = [LogisticsProvidersGatewayService];

// Logistics gateway services, and nothing else — the same split as PaymentsGatewayServicesModule.
@Module({
  imports: [LogisticsProviderAccountDomainModule],
  providers: services,
  exports: services,
})
export class LogisticsGatewayServicesModule {}
