import { Module } from '@nestjs/common';
import { OrderPackagesDomainRepository } from './repositories/order-packages.repository';
import { OrderPackagesDomainService } from './services/order-packages.service';

@Module({
  providers: [OrderPackagesDomainService, OrderPackagesDomainRepository],
  exports: [OrderPackagesDomainService, OrderPackagesDomainRepository],
})
export class OrderPackagesDomainModule {}
