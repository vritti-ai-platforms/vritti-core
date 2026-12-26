import { Module } from '@nestjs/common';
import { PriceExclusionGroupsDomainRepository } from './repositories/price-exclusion-groups.repository';
import { PriceExclusionGroupsDomainService } from './services/price-exclusion-groups.service';

@Module({
  providers: [PriceExclusionGroupsDomainService, PriceExclusionGroupsDomainRepository],
  exports: [PriceExclusionGroupsDomainService],
})
export class PriceExclusionGroupsDomainModule {}
