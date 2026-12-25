import { Injectable } from '@nestjs/common';
import type { Catalog } from '@/db/schema';
import { ListingFilterDto, ListingFilterKindValues } from '../dto/entity/listing-filter.dto';
import {
  StorefrontListingDto,
  type StorefrontListingRow,
  type StorefrontListingsDto,
} from '../dto/entity/storefront-listing.dto';
import { buildVariantAxes, type CatalogListingDetailDto } from '../dto/entity/variant-axis.dto';
import { LISTINGS_PER_PAGE, type ListingQueryDto, ListingSortValues } from '../dto/request/listing-query.dto';
import {
  CatalogStorefrontDomainRepository,
  type ListingFilterSelection,
  type StorefrontListingLine,
} from '../repositories/catalog-storefront.repository';
import { CatalogPricingDomainService } from './catalog-pricing.service';

// Who a storefront read is priced for, on which day
export interface StorefrontBuyer {
  partyId: string | null;
  siteId: string | null;
  onDate: string;
}

// What a catalog shows a storefront: its listings that are on sale and that its pricing scheme gives a price
@Injectable()
export class CatalogStorefrontDomainService {
  constructor(
    private readonly repository: CatalogStorefrontDomainRepository,
    private readonly pricing: CatalogPricingDomainService,
  ) {}

  // One page of what a catalog offers a buyer. Every matching listing is priced before paging, since a listing with no
  // price is not offered and a price sort needs every price
  async findListings(catalog: Catalog, buyer: StorefrontBuyer, query: ListingQueryDto): Promise<StorefrontListingsDto> {
    const page = query.page ?? 1;
    const perPage = query.perPage ?? LISTINGS_PER_PAGE;
    const sort = query.sort ?? ListingSortValues.FEATURED;

    const lines = await this.repository.findLines(catalog.id, {
      filters: query.filters,
      newestFirst: sort === ListingSortValues.NEWEST,
    });
    const rows = await this.priced(catalog, buyer, lines);
    if (sort === ListingSortValues.PRICE_ASC) rows.sort((a, b) => CatalogStorefrontDomainService.byPrice(a, b));
    if (sort === ListingSortValues.PRICE_DESC) rows.sort((a, b) => CatalogStorefrontDomainService.byPrice(b, a));

    const start = (page - 1) * perPage;
    return {
      items: rows.slice(start, start + perPage).map((row) => StorefrontListingDto.from(row)),
      total: rows.length,
      page,
      perPage,
    };
  }

  // One listing by code, with the axes a product page switches on
  async findListingByCode(
    catalog: Catalog,
    buyer: StorefrontBuyer,
    code: string,
  ): Promise<CatalogListingDetailDto | null> {
    const [line] = await this.repository.findLines(catalog.id, { codes: [code] });
    if (!line) return null;
    const [row] = await this.priced(catalog, buyer, [line]);
    if (!row) return null;

    // A sibling is offered only when it has a price too
    const siblingLines = await this.repository.findLines(catalog.id, { offeringId: line.offeringId });
    const offered = new Set(
      (await this.priced(catalog, buyer, siblingLines)).map((sibling) => sibling.offeringVariantId),
    );
    const siblings = await this.repository.findAvailableSiblings(catalog.id, line.offeringId);
    return {
      listing: StorefrontListingDto.from(row),
      axes: buildVariantAxes(
        siblings.filter((sibling) => offered.has(sibling.variantId)),
        row.offeringVariantId,
      ),
    };
  }

  // Prices variants the caller already holds, narrowed by the same filters the paged read takes
  async findListingsByCodes(
    catalog: Catalog,
    buyer: StorefrontBuyer,
    codes: string[],
    filters: ListingFilterSelection[] = [],
  ): Promise<StorefrontListingDto[]> {
    const lines = await this.repository.findLines(catalog.id, { codes, filters });
    return (await this.priced(catalog, buyer, lines)).map((row) => StorefrontListingDto.from(row));
  }

  // The filter rail: dimension groups then attribute groups, each value carrying how many products have it
  async findFilters(catalog: Catalog): Promise<ListingFilterDto[]> {
    const [dimensions, attributes] = await Promise.all([
      this.repository.findListingDimensions(catalog.id),
      this.repository.findListingAttributes(catalog.id),
    ]);
    return [
      ...ListingFilterDto.group(dimensions, ListingFilterKindValues.DIMENSION),
      ...ListingFilterDto.group(attributes, ListingFilterKindValues.ATTRIBUTE),
    ];
  }

  // The lines the catalog's pricing scheme prices for this buyer, in the order given
  private async priced(
    catalog: Catalog,
    buyer: StorefrontBuyer,
    lines: StorefrontListingLine[],
  ): Promise<StorefrontListingRow[]> {
    if (lines.length === 0) return [];
    const prices = await this.pricing.priceVariants({
      catalogId: catalog.id,
      partyId: buyer.partyId,
      siteId: buyer.siteId,
      onDate: buyer.onDate,
      codes: lines.map((line) => line.code),
    });
    return lines.flatMap((line) => {
      const listing = prices.listings.get(line.code);
      if (!listing?.isSellable || !listing.price.priced) return [];
      return [
        {
          id: line.id,
          offeringVariantId: line.offeringVariantId,
          code: line.code,
          name: line.name,
          dimensions: line.dimensions,
          attributes: line.attributes,
          priceCurrency: catalog.currencyCode,
          priceAmount: listing.price.unitPrice,
        },
      ];
    });
  }

  private static byPrice(a: StorefrontListingRow, b: StorefrontListingRow): number {
    if (a.priceAmount === b.priceAmount) return a.code.localeCompare(b.code);
    return a.priceAmount < b.priceAmount ? -1 : 1;
  }
}
