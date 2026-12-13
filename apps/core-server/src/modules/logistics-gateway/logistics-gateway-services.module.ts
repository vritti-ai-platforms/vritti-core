import { LogisticsProviderAccountDomainModule } from '@domain/logistics-provider-account/logistics-provider-account.module';
import { LogisticsProviderAssignmentDomainModule } from '@domain/logistics-provider-assignment/logistics-provider-assignment.module';
import { SiteDomainModule } from '@domain/site/site.module';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheModule } from '@vritti/api-sdk/cache';
import { SiteCourierAccountsService } from './couriers/services/site-courier-accounts.service';
import { DeliveryCheckService } from './delivery-check/services/delivery-check.service';
import { ServiceabilityCacheService } from './delivery-check/services/serviceability-cache.service';
import { LogisticsProvidersGatewayService } from './providers/services/logistics-providers-gateway.service';

const services = [LogisticsProvidersGatewayService, SiteCourierAccountsService, DeliveryCheckService];

// Logistics gateway services, and nothing else — the same split as PaymentsGatewayServicesModule.
@Module({
  imports: [
    LogisticsProviderAccountDomainModule,
    LogisticsProviderAssignmentDomainModule,
    SiteDomainModule,
    // Driver from validated config: lru = in-memory per-instance (default); redis = shared across instances
    CacheModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        driver: config.get<'lru' | 'redis'>('CACHE_DRIVER') ?? 'lru',
        lru: { max: 5000 },
      }),
    }),
  ],
  providers: [...services, ServiceabilityCacheService],
  exports: services,
})
export class LogisticsGatewayServicesModule {}
