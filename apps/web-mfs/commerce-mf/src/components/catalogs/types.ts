import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type { CatalogChannelData } from '@/schemas/catalog-channels';
import type {
  AddCatalogListingItem,
  CatalogCounts,
  CatalogCurrencyData,
  CatalogData,
  CatalogListingData,
  CatalogListingsTableResponse,
  CatalogsTableResponse,
  SetCatalogListingPriceFormData,
} from '@/schemas/catalogs';

export interface CatalogPermissions {
  featureCode: string;
  view: string;
  add: string;
  edit: string;
  delete: string;
  currencies: { view: string; add: string; delete: string };
  prices: { view: string; set: string; clear: string };
  listings: { view: string; add: string; edit: string; delete: string; setAvailability: string };
}

type Mutation<TData, TVars> = (
  options?: Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>,
) => UseMutationResult<TData, AxiosError, TVars>;

export type AddCatalogListingsPayload = { catalogId: string; items: AddCatalogListingItem[] };
export type CreateCatalogPayload = { name: string; taxInclusive: boolean };
export type UpdateCatalogPayload = { name?: string; taxInclusive?: boolean; isActive?: boolean };
export type ListingRef = { catalogId: string; listingId: string };

export type UseCatalogsTable = (options?: { enabled?: boolean }) => {
  data: CatalogsTableResponse | undefined;
  isLoading: boolean;
};
export type UseSuspenseCatalog = (id: string) => { data: CatalogData };
export type UseCatalogCounts = (id: string) => { data: CatalogCounts | undefined; isLoading: boolean };
export type UseCatalogListingsTable = (
  catalogId: string,
  options?: { enabled?: boolean },
) => { data: CatalogListingsTableResponse | undefined; isLoading: boolean };
export type UseCatalogCurrencies = (catalogId: string) => {
  data: CatalogCurrencyData[] | undefined;
  isLoading: boolean;
};
export type UseCatalogCurrencyListingsTable = (
  catalogId: string,
  currencyCode: CurrencyCode,
) => { data: CatalogListingsTableResponse | undefined; isLoading: boolean };
export type UseCatalogChannelsForCatalog = (catalogId: string) => {
  data: CatalogChannelData[] | undefined;
  isLoading: boolean;
};

export type UseCreateCatalog = Mutation<CreateResponse<CatalogData>, CreateCatalogPayload>;
export type UseUpdateCatalog = Mutation<SuccessResponse, { id: string; data: UpdateCatalogPayload }>;
export type UseDeleteCatalog = Mutation<SuccessResponse, string>;
export type UseAddCatalogListings = Mutation<CreateResponse<CatalogListingData[]>, AddCatalogListingsPayload>;
export type UseDeleteCatalogListing = Mutation<SuccessResponse, ListingRef>;
export type UseSetCatalogListingPrice = Mutation<SuccessResponse, SetCatalogListingPriceFormData & ListingRef>;
export type UseClearCatalogListingPrice = Mutation<SuccessResponse, ListingRef & { currencyCode: CurrencyCode }>;
export type BulkListingsRef = { catalogId: string; ids: string[] };
export type UseBulkRemoveCatalogListings = Mutation<SuccessResponse, BulkListingsRef>;
export type UseBulkSetCatalogListingPrice = Mutation<SuccessResponse, BulkListingsRef & { price: CurrencyValue }>;
export type UseBulkClearCatalogListingPrices = Mutation<
  SuccessResponse,
  BulkListingsRef & { currencyCodes: CurrencyCode[] }
>;
export type UseBulkSetCatalogListingAvailability = Mutation<
  SuccessResponse,
  BulkListingsRef & { channelIds: string[]; visible: boolean }
>;
export type UseAddCatalogCurrency = Mutation<SuccessResponse, { catalogId: string; currencyCode: CurrencyCode }>;
export type UseRemoveCatalogCurrency = Mutation<SuccessResponse, { catalogId: string; currencyCode: CurrencyCode }>;
export type UseSetCatalogListingChannelVisibility = Mutation<
  SuccessResponse,
  ListingRef & { channelId: string; visible: boolean }
>;
