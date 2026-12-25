import { PriceElementsDomainModule } from '@domain/price-elements/price-elements.module';
import { PriceListsDomainModule } from '@domain/price-lists/price-lists.module';
import { PriceSearchSequencesDomainModule } from '@domain/price-search-sequences/price-search-sequences.module';
import { PricingSchemesDomainModule } from '@domain/pricing-schemes/pricing-schemes.module';
import { Module } from '@nestjs/common';
import { PriceElementsController } from './price-elements/price-elements.controller';
import { PriceListsController } from './price-lists/price-lists.controller';
import { PriceSearchSequencesController } from './price-search-sequences/price-search-sequences.controller';
import { PricingSchemesController } from './pricing-schemes/pricing-schemes.controller';
import { PricingStarterController } from './starter/pricing-starter.controller';
import { PricingStarterService } from './starter/pricing-starter.service';

@Module({
  imports: [
    PriceElementsDomainModule,
    PriceListsDomainModule,
    PriceSearchSequencesDomainModule,
    PricingSchemesDomainModule,
  ],
  controllers: [
    PriceElementsController,
    PriceListsController,
    PriceSearchSequencesController,
    PricingSchemesController,
    PricingStarterController,
  ],
  providers: [PricingStarterService],
})
export class OrgPricingModule {}
