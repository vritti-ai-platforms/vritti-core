import { Module } from '@nestjs/common';
import { UomDomainRepository } from './repositories/uom.repository';
import { UomMeasuresDomainRepository } from './repositories/uom-measures.repository';

@Module({
  providers: [UomDomainRepository, UomMeasuresDomainRepository],
  exports: [UomDomainRepository, UomMeasuresDomainRepository],
})
export class UomDomainModule {}
