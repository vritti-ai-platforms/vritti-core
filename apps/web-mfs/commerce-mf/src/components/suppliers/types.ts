import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { ChartQueryOptions } from '@vritti/quantum-ui/Chart';
import type { CreateResponse, SuccessResponse, TableResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  AddSupplierItemPricePayload,
  SupplierItemCounts,
  SupplierItemPriceHistory,
  SupplierItemPriceRow,
  SupplierSiteItemDataTableResponse,
  SupplierSiteItemDetail,
  UpdateSupplierItemPricePayload,
  UpdateSupplierSiteItemVars,
} from '@/schemas/suppliers';

export interface SupplierSiteItemPagePermissions {
  editTerms: string;
}

export interface SupplierItemPricesPermissions {
  view: string;
  add: string;
  edit: string;
  delete: string;
  // MRP on a price: view shows it, edit lets it be entered
  mrp: { view: string; edit: string };
}

export interface UpdateSitePriceVars {
  priceId: string;
  data: UpdateSupplierItemPricePayload;
}

type MutationOptions<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;
type MutationResult<TData, TVars> = UseMutationResult<TData, AxiosError, TVars>;

export type UseSiteItemsTable = (supplierId: string) => {
  data: SupplierSiteItemDataTableResponse | undefined;
  isLoading: boolean;
};
export type UseSiteItem = (supplierId: string, itemId: string) => { data: SupplierSiteItemDetail };
export type UseSiteItemCounts = (
  supplierId: string,
  itemId: string,
) => { data: SupplierItemCounts | undefined; isLoading: boolean };
export type UseUpdateSiteItem = (
  supplierId: string,
  itemId: string,
  options?: MutationOptions<SuccessResponse, UpdateSupplierSiteItemVars>,
) => MutationResult<SuccessResponse, UpdateSupplierSiteItemVars>;

export type UsePricesTable = (
  supplierId: string,
  itemId: string,
) => { data: TableResponse<SupplierItemPriceRow> | undefined; isLoading: boolean; isFetching: boolean };
export type UsePriceHistoryQuery = (
  supplierId: string,
  itemId: string,
) => ChartQueryOptions<SupplierItemPriceHistory, AxiosError>;
export type UseAddPrice = (
  supplierId: string,
  itemId: string,
  options?: MutationOptions<CreateResponse<SupplierItemPriceRow[]>, AddSupplierItemPricePayload>,
) => MutationResult<CreateResponse<SupplierItemPriceRow[]>, AddSupplierItemPricePayload>;
export type UseUpdatePrice = (
  supplierId: string,
  itemId: string,
  options?: MutationOptions<SuccessResponse, UpdateSitePriceVars>,
) => MutationResult<SuccessResponse, UpdateSitePriceVars>;
export type UseDeletePrice = (
  supplierId: string,
  itemId: string,
  options?: MutationOptions<SuccessResponse, string>,
) => MutationResult<SuccessResponse, string>;
