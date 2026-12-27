import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { Module } from '@nestjs/common';
import { OrgExchangeRatesController } from './exchange-rates.controller';

@Module({
  imports: [ExchangeRatesDomainModule],
  controllers: [OrgExchangeRatesController],
})
export class OrgExchangeRatesModule {}
