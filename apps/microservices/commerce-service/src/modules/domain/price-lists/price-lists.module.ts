import { Module } from '@nestjs/common';
import { PriceListsDomainRepository } from './repositories/price-lists.repository';
import { PriceListsDomainService } from './services/price-lists.service';

@Module({
  providers: [PriceListsDomainService, PriceListsDomainRepository],
  exports: [PriceListsDomainService],
})
export class PriceListsDomainModule {}
