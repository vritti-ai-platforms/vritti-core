import { Module } from '@nestjs/common';
import { UomDomainRepository } from './repositories/uom.repository';
import { UomMeasuresDomainRepository } from './repositories/uom-measures.repository';
import { UomDomainService } from './services/uom.service';
import { UomMeasuresDomainService } from './services/uom-measures.service';

@Module({
  providers: [UomDomainService, UomMeasuresDomainService, UomDomainRepository, UomMeasuresDomainRepository],
  exports: [UomDomainService, UomMeasuresDomainService, UomDomainRepository],
})
export class UomDomainModule {}
