import { SiteDomainModule } from '@domain/site/site.module';
import { Module } from '@nestjs/common';
import { SiteCourierAccountsService } from './couriers/services/site-courier-accounts.service';
import { DeliveryCheckService } from './delivery-check/services/delivery-check.service';
import { ServiceabilityCacheService } from './delivery-check/services/serviceability-cache.service';

const services = [SiteCourierAccountsService, DeliveryCheckService];

// Logistics gateway services, and nothing else — the same split as PaymentsGatewayServicesModule.
@Module({
  imports: [SiteDomainModule],
  providers: [...services, ServiceabilityCacheService],
  exports: services,
})
export class LogisticsGatewayServicesModule {}
