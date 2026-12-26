import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { PriceElementSourceValues } from '@/db/schema';
import { type EngineBuyer, type PricedLine, priceLine } from '../pricing/price-engine';
import { CatalogPricingDomainRepository, type VariantUnitSizeRow } from '../repositories/catalog-pricing.repository';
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

// A variant to price and how many sales units of it the buyer holds
export interface PricingLine {
  code: string;
  quantity: number;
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

  // Prices variants from a catalog for one buyer on one day by running the catalog's pricing scheme over its records;
  // each line's quantity picks the scale of a record scaled by quantity
  async priceVariants(input: {
    catalogId: string;
    partyId: string | null;
    siteId: string | null;
    onDate: string;
    lines: PricingLine[];
  }): Promise<CatalogPrices> {
    const catalog = await this.catalogs.requireCatalog(input.catalogId);
    const quantities = new Map(input.lines.map((line) => [line.code, line.quantity]));
    const listings = await this.repository.findListings(catalog.id, [...quantities.keys()]);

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
    const units = await this.unitsPerSalesUnit(
      listings.map((listing) => ({ offeringVariantId: listing.offeringVariantId, salesUomId: listing.salesUomId })),
      records.flatMap((record) => [record.uomId, record.scaleUomId]),
    );

    const priced = new Map<string, PricedListing>();
    for (const listing of listings) {
      // A variant listed at several MRPs is priced from its first listing, the one at the current MRP
      if (priced.has(listing.code)) continue;
      const quantity = quantities.get(listing.code);
      const unitsPerSalesUnit = units.get(listing.offeringVariantId);
      if (quantity === undefined || !unitsPerSalesUnit) continue;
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
          quantity: String(quantity),
          unitsPerSalesUnit,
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

  // For each variant, how many of each named unit one of its sales units comes to. The sales unit itself is always 1;
  // another unit of the sales unit's group follows the units' own sizes; any other unit goes through the one item the
  // variant is made of, and is left out when the variant is a bundle or the item cannot be counted in it
  async unitsPerSalesUnit(
    variants: { offeringVariantId: string; salesUomId: string }[],
    uomIds: (string | null)[],
  ): Promise<Map<string, Map<string, string>>> {
    const result = new Map<string, Map<string, string>>(
      variants.map((variant) => [variant.offeringVariantId, new Map([[variant.salesUomId, '1']])]),
    );
    const named = [...new Set(uomIds.flatMap((id) => (id ? [id] : [])))];
    const rows = await this.repository.findUnitSizes([...result.keys()], named);
    for (const row of rows) {
      const factor = CatalogPricingDomainService.factorOf(row);
      if (factor !== undefined) result.get(row.offeringVariantId)?.set(row.uomId, factor);
    }
    return result;
  }

  private static factorOf(row: VariantUnitSizeRow): string | undefined {
    if (row.uomId === row.salesUomId) return '1';
    if (row.unitGroupId === row.salesGroupId) {
      return new Decimal(row.salesBaseUomQty)
        .times(row.unitUomQty)
        .div(new Decimal(row.salesUomQty).times(row.unitBaseUomQty))
        .toString();
    }
    if (row.itemLines !== 1 || row.itemQuantity === null) return undefined;
    if (row.stockUnitsPerItemUnit === null || row.stockUnitsPerUnit === null) return undefined;
    return new Decimal(row.itemQuantity).times(row.stockUnitsPerItemUnit).div(row.stockUnitsPerUnit).toString();
  }
}
