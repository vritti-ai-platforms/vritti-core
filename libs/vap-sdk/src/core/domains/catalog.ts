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

export type FilterKind = 'DIMENSION' | 'ATTRIBUTE';

export type ListingSort = 'FEATURED' | 'PRICE_ASC' | 'PRICE_DESC' | 'NEWEST';

export type ListingFilter = {
  kind: FilterKind;
  code: string;
  name: string;
  sortOrder: number;
  values: { code: string; name: string; count: number }[];
};

export type ListingFilterSelection = { code: string; values: string[] };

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

export type VariantOption = {
  code: string;
  name: string;
  selected: boolean;
  variantCode: string | null;
};

export type VariantAxis = {
  code: string;
  name: string;
  sortOrder: number;
  options: VariantOption[];
};

export type CatalogListingDetail = {
  listing: CatalogListing;
  axes: VariantAxis[];
};

export type CatalogListing = {
  id: string;
  code: string;
  name: string;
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

    // One listing by code, with the axes its product page switches on.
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
