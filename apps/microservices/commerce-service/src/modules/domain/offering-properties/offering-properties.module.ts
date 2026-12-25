import { Module } from '@nestjs/common';
import { OfferingPropertiesDomainRepository } from './repositories/offering-properties.repository';
import { OfferingPropertiesDomainService } from './services/offering-properties.service';

@Module({
  providers: [OfferingPropertiesDomainService, OfferingPropertiesDomainRepository],
  exports: [OfferingPropertiesDomainService, OfferingPropertiesDomainRepository],
})
export class OfferingPropertiesDomainModule {}
