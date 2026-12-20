import { Module } from '@nestjs/common';
import { DeliveryPackagesDomainRepository } from './repositories/delivery-packages.repository';
import { DeliveryPackagesDomainService } from './services/delivery-packages.service';

@Module({
  providers: [DeliveryPackagesDomainService, DeliveryPackagesDomainRepository],
  exports: [DeliveryPackagesDomainService, DeliveryPackagesDomainRepository],
})
export class DeliveryPackagesDomainModule {}
