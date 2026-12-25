import { Module } from '@nestjs/common';
import { CatalogListingsDomainRepository } from './repositories/catalog-listings.repository';
import { CatalogPriceRecordsDomainRepository } from './repositories/catalog-price-records.repository';
import { CatalogPricingDomainRepository } from './repositories/catalog-pricing.repository';
import { CatalogStorefrontDomainRepository } from './repositories/catalog-storefront.repository';
import { CatalogsDomainRepository } from './repositories/catalogs.repository';
import { PriceListMembersDomainRepository } from './repositories/price-list-members.repository';
import { CatalogListingsDomainService } from './services/catalog-listings.service';
import { CatalogPriceRecordsDomainService } from './services/catalog-price-records.service';
import { CatalogPricingDomainService } from './services/catalog-pricing.service';
import { CatalogStorefrontDomainService } from './services/catalog-storefront.service';
import { CatalogsDomainService } from './services/catalogs.service';
import { PriceListMembersDomainService } from './services/price-list-members.service';

@Module({
  providers: [
    CatalogsDomainService,
    CatalogListingsDomainService,
    CatalogPriceRecordsDomainService,
    CatalogPricingDomainService,
    CatalogStorefrontDomainService,
    PriceListMembersDomainService,
    CatalogsDomainRepository,
    CatalogStorefrontDomainRepository,
    CatalogPricingDomainRepository,
    CatalogListingsDomainRepository,
    CatalogPriceRecordsDomainRepository,
    PriceListMembersDomainRepository,
  ],
  exports: [
    CatalogsDomainService,
    CatalogListingsDomainService,
    CatalogPriceRecordsDomainService,
    CatalogPricingDomainService,
    CatalogStorefrontDomainService,
    PriceListMembersDomainService,
  ],
})
export class CatalogsDomainModule {}
