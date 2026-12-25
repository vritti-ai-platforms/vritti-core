import { Module } from '@nestjs/common';
import { PricingSchemesDomainRepository } from './repositories/pricing-schemes.repository';
import { PricingSchemesDomainService } from './services/pricing-schemes.service';

@Module({
  providers: [PricingSchemesDomainService, PricingSchemesDomainRepository],
  exports: [PricingSchemesDomainService],
})
export class PricingSchemesDomainModule {}
