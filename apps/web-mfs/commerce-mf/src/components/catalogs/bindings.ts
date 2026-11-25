import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type {
  CatalogPermissions,
  UseAddCatalogCurrency,
  UseAddCatalogListings,
  UseBulkClearCatalogListingPrices,
  UseBulkRemoveCatalogListings,
  UseBulkSetCatalogListingAvailability,
  UseBulkSetCatalogListingPrice,
  UseCatalogChannelsForCatalog,
  UseCatalogCounts,
  UseCatalogCurrencies,
  UseCatalogCurrencyListingsTable,
  UseCatalogListingsTable,
  UseCatalogsTable,
  UseClearCatalogListingPrice,
  UseCreateCatalog,
  UseDeleteCatalog,
  UseDeleteCatalogListing,
  UseRemoveCatalogCurrency,
  UseSetCatalogListingChannelVisibility,
  UseSetCatalogListingPrice,
  UseSuspenseCatalog,
  UseUpdateCatalog,
} from './types';

export interface CatalogsBinding {
  permissions: CatalogPermissions;
  listDescription: string;
  tableKey: readonly unknown[];
  listingsTableKey: (catalogId: string) => readonly unknown[];
  currencyListingsTableKey: (catalogId: string, currencyCode: CurrencyCode) => readonly unknown[];
  tableSlug: string;
  listingsTableSlug: (catalogId: string) => string;
  pricesTableSlug: (catalogId: string) => string;

  useCatalogsTable: UseCatalogsTable;
  useCatalog: UseSuspenseCatalog;
  useCatalogCounts: UseCatalogCounts;
  useCreateCatalog: UseCreateCatalog;
  useUpdateCatalog: UseUpdateCatalog;
  useDeleteCatalog: UseDeleteCatalog;

  useListingsTable: UseCatalogListingsTable;
  useAddListings: UseAddCatalogListings;
  useDeleteListing: UseDeleteCatalogListing;
  useSetListingPrice: UseSetCatalogListingPrice;
  useSetListingChannelVisibility: UseSetCatalogListingChannelVisibility;
  useClearListingPrice: UseClearCatalogListingPrice;

  useBulkRemoveListings: UseBulkRemoveCatalogListings;
  useBulkSetListingPrice: UseBulkSetCatalogListingPrice;
  useBulkClearListingPrices: UseBulkClearCatalogListingPrices;
  useBulkSetListingAvailability: UseBulkSetCatalogListingAvailability;

  useCurrencies: UseCatalogCurrencies;
  useCurrencyListingsTable: UseCatalogCurrencyListingsTable;
  useAddCurrency: UseAddCatalogCurrency;
  useRemoveCurrency: UseRemoveCatalogCurrency;

  useChannelsForCatalog: UseCatalogChannelsForCatalog;
}
