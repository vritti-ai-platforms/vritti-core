import { Injectable } from '@nestjs/common';
import { PriceElementSourceValues } from '@/db/schema';
import { type EngineBuyer, type PricedLine, priceLine } from '../pricing/price-engine';
import { CatalogPricingDomainRepository } from '../repositories/catalog-pricing.repository';
import { CatalogsDomainService } from './catalogs.service';

export interface PricedListing {
  listingId: string;
  offeringVariantId: string;
  offeringId: string;
  code: string;
  offeringName: string;
  deliveringSiteId: string | null;
  // False when the listing, the variant or its offering is switched off
  isSellable: boolean;
  price: PricedLine;
}

export interface CatalogPrices {
  catalogId: string;
  currencyCode: string;
  taxInclusive: boolean;
  // Keyed by variant code; a code the catalog does not list is absent
  listings: Map<string, PricedListing>;
}

@Injectable()
export class CatalogPricingDomainService {
  constructor(
    private readonly repository: CatalogPricingDomainRepository,
    private readonly catalogs: CatalogsDomainService,
  ) {}

  // Prices variants from a catalog for one buyer on one day by running the catalog's pricing scheme over its records
  async priceVariants(input: {
    catalogId: string;
    partyId: string | null;
    siteId: string | null;
    onDate: string;
    codes: string[];
  }): Promise<CatalogPrices> {
    const catalog = await this.catalogs.requireCatalog(input.catalogId);
    const listings = await this.repository.findListings(catalog.id, [...new Set(input.codes)]);

    const steps = await this.repository.findSchemeSteps(catalog.pricingSchemeId);
    const recordElementIds = steps.flatMap((step) =>
      step.element && step.element.source === PriceElementSourceValues.RECORD ? [step.element.id] : [],
    );
    const [records, priceListIds, categoryChains] = await Promise.all([
      this.repository.findRecords(catalog.id, recordElementIds, input.onDate),
      this.repository.findPriceListIds(catalog.id, input.partyId, input.siteId),
      this.repository.findCategoryChains([
        ...new Set(listings.flatMap((listing) => (listing.categoryId ? [listing.categoryId] : []))),
      ]),
    ]);
    const buyer: EngineBuyer = { partyId: input.partyId, siteId: input.siteId, priceListIds };

    const priced = new Map<string, PricedListing>();
    for (const listing of listings) {
      // A variant listed at several MRPs is priced from its first listing, the one at the current MRP
      if (priced.has(listing.code)) continue;
      const categoryIds = listing.categoryId ? categoryChains.get(listing.categoryId) : undefined;
      priced.set(listing.code, {
        listingId: listing.listingId,
        offeringVariantId: listing.offeringVariantId,
        offeringId: listing.offeringId,
        code: listing.code,
        offeringName: listing.offeringName,
        deliveringSiteId: listing.deliveringSiteId,
        isSellable: listing.isSellable,
        price: priceLine(steps, records, buyer, {
          offeringVariantId: listing.offeringVariantId,
          categoryIds: categoryIds ?? [],
          mrp: listing.mrpCurrencyCode === catalog.currencyCode ? listing.mrpAmount : null,
          // Cost comes from the delivering site's valuation price, which is not kept yet
          cost: null,
        }),
      });
    }

    return {
      catalogId: catalog.id,
      currencyCode: catalog.currencyCode,
      taxInclusive: catalog.taxInclusive,
      listings: priced,
    };
  }
}
