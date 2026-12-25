import { Module } from '@nestjs/common';
import { PropertiesDomainRepository } from './repositories/properties.repository';
import { PropertyValuesDomainRepository } from './repositories/property-values.repository';
import { PropertiesDomainService } from './services/properties.service';

@Module({
  providers: [PropertiesDomainService, PropertiesDomainRepository, PropertyValuesDomainRepository],
  exports: [PropertiesDomainService, PropertiesDomainRepository, PropertyValuesDomainRepository],
})
export class PropertiesDomainModule {}
