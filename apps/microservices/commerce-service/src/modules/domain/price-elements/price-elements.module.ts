import { Module } from '@nestjs/common';
import { PriceElementsDomainRepository } from './repositories/price-elements.repository';
import { PriceElementsDomainService } from './services/price-elements.service';

@Module({
  providers: [PriceElementsDomainService, PriceElementsDomainRepository],
  exports: [PriceElementsDomainService],
})
export class PriceElementsDomainModule {}
