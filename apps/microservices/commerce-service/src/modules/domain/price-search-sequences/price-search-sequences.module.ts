import { Module } from '@nestjs/common';
import { PriceSearchSequencesDomainRepository } from './repositories/price-search-sequences.repository';
import { PriceSearchSequencesDomainService } from './services/price-search-sequences.service';

@Module({
  providers: [PriceSearchSequencesDomainService, PriceSearchSequencesDomainRepository],
  exports: [PriceSearchSequencesDomainService],
})
export class PriceSearchSequencesDomainModule {}
