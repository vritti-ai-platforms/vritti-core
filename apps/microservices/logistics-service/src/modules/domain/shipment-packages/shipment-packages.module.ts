import { Module } from '@nestjs/common';
import { ShipmentPackagesDomainRepository } from './repositories/shipment-packages.repository';
import { ShipmentPackagesDomainService } from './services/shipment-packages.service';

@Module({
  providers: [ShipmentPackagesDomainService, ShipmentPackagesDomainRepository],
  exports: [ShipmentPackagesDomainService, ShipmentPackagesDomainRepository],
})
export class ShipmentPackagesDomainModule {}
