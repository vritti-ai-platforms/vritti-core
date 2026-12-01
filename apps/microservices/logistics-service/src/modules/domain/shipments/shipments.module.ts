import { Module } from '@nestjs/common';
import { ShipmentsDomainRepository } from './repositories/shipments.repository';

@Module({
  providers: [ShipmentsDomainRepository],
  exports: [ShipmentsDomainRepository],
})
export class ShipmentsDomainModule {}
