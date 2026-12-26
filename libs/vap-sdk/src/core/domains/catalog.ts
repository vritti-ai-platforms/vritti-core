import type { ApolloClient } from '@apollo/client';
import {
  CATALOG_LISTING_QUERY_BY_CODE,
  CATALOG_LISTINGS_BY_CODES_QUERY,
  CATALOG_LISTINGS_QUERY,
} from '../graphql/catalog.js';
import { requireData, run } from '../transport/errors.js';
import { cacheFor } from '../transport/response-cache-store.js';
import type { Money } from '../types.js';
import { contextForScope, type RequestContext, requireChannel } from '../types.js';

export type PropertyType = 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'DATE' | 'VALUE_LIST';

export type ListingSort = 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC' | 'NEWEST';

export type PropertyUnit = { symbol: string; name: string };

// One value of a property. `key` is what a filter names it by; the typed fields are set for the property's type:
// number, baseNumber and unit on a NUMBER, boolean on a BOOLEAN, date on a DATE
export type PropertyValue = {
  key: string;
  label: string;
  number: string | null;
  baseNumber: string | null;
  unit: PropertyUnit | null;
  boolean: boolean | null;
  date: string | null;
};

// One property a listing shows, with the value or values it has
export type ListingProperty = {
  code: string;
  name: string;
  type: PropertyType;
  isVariant: boolean;
  sortOrder: number;
  values: PropertyValue[];
};

// One property the listings can be filtered by. A NUMBER filter's min, max and a range sent back are in `unit`
export type ListingFilter = {
  code: string;
  name: string;
  type: PropertyType;
  isVariant: boolean;
  sortOrder: number;
  unit: PropertyUnit | null;
  min: string | null;
  max: string | null;
  values: { key: string; label: string; count: number }[];
};

// What a shopper picked for one property: some of its values, a number range in the filter's unit, a date range, or
// yes or no
export type ListingFilterSelection = {
  code: string;
  values?: string[];
  min?: string;
  max?: string;
  from?: string;
  to?: string;
  is?: boolean;
};

export type ListingQuery = {
  filters?: ListingFilterSelection[];
  page?: number;
  perPage?: number;
  sort?: ListingSort;
};

export type CatalogListings = {
  items: CatalogListing[];
  total: number;
  page: number;
  perPage: number;
  filters: ListingFilter[];
};

// One value a product comes in, and the sibling that has it while holding every other option where it is
export type VariantOptionValue = {
  value: PropertyValue;
  selected: boolean;
  variantCode: string | null;
};

// One property a product comes in several values of
export type VariantOption = {
  code: string;
  name: string;
  type: PropertyType;
  sortOrder: number;
  values: VariantOptionValue[];
};

export type CatalogListingDetail = {
  listing: CatalogListing;
  variantOptions: VariantOption[];
};

export type CatalogListing = {
  id: string;
  code: string;
  name: string;
  properties: ListingProperty[];
  price: Money;
};

// What a sales organization sells through one of its channels, priced by that channel's catalog.
export function createCatalogOperations(client: ApolloClient, context: RequestContext = {}, channel?: string | null) {
  // Resolved per call: a storefront with no sales organization configured must still be able to use everything else
  const requestContext = (cacheSeconds?: number) => ({
    requestContext: contextForScope(context, 'salesOrg'),
    responseCache: cacheFor(cacheSeconds),
  });

  return {
    // One page of what is sellable, with the filter rail that produced it.
    async listings(query: ListingQuery = {}, options: { cacheSeconds?: number } = {}): Promise<CatalogListings> {
      const variables = {
        channelId: requireChannel(channel),
        filters: query.filters,
        page: query.page,
        perPage: query.perPage,
        sort: query.sort,
      };
      return run(async () => {
        const r = await client.query({
          query: CATALOG_LISTINGS_QUERY,
          variables,
          context: requestContext(options.cacheSeconds),
        });
        return requireData(r.data).catalogListings as CatalogListings;
      });
    },

    // One listing by code, with the variant options its product page switches on.
    async listingByCode(code: string, options: { cacheSeconds?: number } = {}): Promise<CatalogListingDetail | null> {
      const variables = { channelId: requireChannel(channel), code };
      return run(async () => {
        const r = await client.query({
          query: CATALOG_LISTING_QUERY_BY_CODE,
          variables,
          context: requestContext(options.cacheSeconds),
        });
        return (requireData(r.data).catalogListingByCode as CatalogListingDetail | null) ?? null;
      });
    },

    // The same range, narrowed to the codes the caller already holds.
    async listingsByCodes(
      codes: string[],
      options: { cacheSeconds?: number; filters?: ListingFilterSelection[] } = {},
    ): Promise<CatalogListing[]> {
      if (codes.length === 0) return [];
      const variables = { channelId: requireChannel(channel), codes, filters: options.filters };
      return run(async () => {
        const r = await client.query({
          query: CATALOG_LISTINGS_BY_CODES_QUERY,
          variables,
          context: requestContext(options.cacheSeconds),
        });
        return requireData(r.data).catalogListingsByCodes as CatalogListing[];
      });
    },
  };
}

export type CatalogOperations = ReturnType<typeof createCatalogOperations>;
