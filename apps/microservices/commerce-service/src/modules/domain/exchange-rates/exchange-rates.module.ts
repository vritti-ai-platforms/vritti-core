import { Module } from '@nestjs/common';
import {
  ExchangeRatesDomainRepository,
  ExchangeRateTypesDomainRepository,
} from './repositories/exchange-rates.repository';
import { ExchangeRatesDomainService } from './services/exchange-rates.service';

@Module({
  providers: [ExchangeRatesDomainService, ExchangeRateTypesDomainRepository, ExchangeRatesDomainRepository],
  exports: [ExchangeRatesDomainService],
})
export class ExchangeRatesDomainModule {}
