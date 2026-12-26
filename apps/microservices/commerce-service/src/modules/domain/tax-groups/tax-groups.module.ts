import { Module } from '@nestjs/common';
import { TaxClassGroupsDomainRepository } from './repositories/tax-class-groups.repository';
import { TaxGroupRatesDomainRepository } from './repositories/tax-group-rates.repository';
import { TaxGroupsDomainRepository } from './repositories/tax-groups.repository';
import { TaxResolutionDomainRepository } from './repositories/tax-resolution.repository';
import { TaxClassGroupsDomainService } from './services/tax-class-groups.service';
import { TaxGroupRatesDomainService } from './services/tax-group-rates.service';
import { TaxGroupsDomainService } from './services/tax-groups.service';
import { TaxResolutionDomainService } from './services/tax-resolution.service';

@Module({
  providers: [
    TaxGroupsDomainRepository,
    TaxGroupRatesDomainRepository,
    TaxClassGroupsDomainRepository,
    TaxResolutionDomainRepository,
    TaxGroupsDomainService,
    TaxGroupRatesDomainService,
    TaxClassGroupsDomainService,
    TaxResolutionDomainService,
  ],
  exports: [
    TaxGroupsDomainService,
    TaxGroupRatesDomainService,
    TaxClassGroupsDomainService,
    TaxResolutionDomainService,
  ],
})
export class TaxGroupsDomainModule {}
