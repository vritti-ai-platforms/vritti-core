import { PriceElementsDomainModule } from '@domain/price-elements/price-elements.module';
import { PriceExclusionGroupsDomainModule } from '@domain/price-exclusion-groups/price-exclusion-groups.module';
import { PriceListsDomainModule } from '@domain/price-lists/price-lists.module';
import { PriceSearchSequencesDomainModule } from '@domain/price-search-sequences/price-search-sequences.module';
import { PricingSchemesDomainModule } from '@domain/pricing-schemes/pricing-schemes.module';
import { Module } from '@nestjs/common';
import { PriceElementsController } from './price-elements/price-elements.controller';
import { PriceExclusionGroupsController } from './price-exclusion-groups/price-exclusion-groups.controller';
import { PriceListsController } from './price-lists/price-lists.controller';
import { PriceSearchSequencesController } from './price-search-sequences/price-search-sequences.controller';
import { PricingSchemesController } from './pricing-schemes/pricing-schemes.controller';

@Module({
  imports: [
    PriceElementsDomainModule,
    PriceExclusionGroupsDomainModule,
    PriceListsDomainModule,
    PriceSearchSequencesDomainModule,
    PricingSchemesDomainModule,
  ],
  controllers: [
    PriceElementsController,
    PriceExclusionGroupsController,
    PriceListsController,
    PriceSearchSequencesController,
    PricingSchemesController,
  ],
})
export class OrgPricingModule {}
