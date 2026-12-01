import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { ChartQueryOptions } from '@vritti/quantum-ui/Chart';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import type { CreateResponse, SuccessResponse, TableResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  CreatedSupplierQuotation,
  SupplierQuotationCounts,
  SupplierQuotationData,
  SupplierQuotationDetail,
  SupplierQuotationItemPayload,
  SupplierQuotationPayload,
  SupplierQuotationsTableResponse,
} from '@/schemas/supplier-quotations';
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

export type UseQuotationsTable = (supplierId: string) => {
  data: SupplierQuotationsTableResponse | undefined;
  isLoading: boolean;
};
export type UseQuotation = (supplierId: string, quotationId: string) => { data: SupplierQuotationDetail };
export type UseQuotationCounts = (
  supplierId: string,
  quotationId: string,
) => { data: SupplierQuotationCounts | undefined; isLoading: boolean };
export type QuotationPath = (quotation: Pick<SupplierQuotationData, 'id' | 'quotationNumber'>) => string;

// The supplier's default currency and every currency it trades in, which a quotation is priced in one of
export type UseSupplierCurrencies = (supplierId: string) => {
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
};
export type AddQuotationItemVars = SupplierQuotationItemPayload & { inventoryItemId: string; uomId: string };
export interface UpdateQuotationItemVars {
  itemId: string;
  data: SupplierQuotationItemPayload;
}
export type UseCreateQuotation = (
  supplierId: string,
  options?: MutationOptions<CreateResponse<CreatedSupplierQuotation>, SupplierQuotationPayload>,
) => MutationResult<CreateResponse<CreatedSupplierQuotation>, SupplierQuotationPayload>;
export type UseUpdateQuotation = (
  supplierId: string,
  quotationId: string,
  options?: MutationOptions<SuccessResponse, Partial<SupplierQuotationPayload>>,
) => MutationResult<SuccessResponse, Partial<SupplierQuotationPayload>>;
export type UseDeleteQuotation = (
  supplierId: string,
  options?: MutationOptions<SuccessResponse, string>,
) => MutationResult<SuccessResponse, string>;
export type UseAddQuotationItem = (
  supplierId: string,
  quotationId: string,
  options?: MutationOptions<SuccessResponse, AddQuotationItemVars>,
) => MutationResult<SuccessResponse, AddQuotationItemVars>;
export type UseUpdateQuotationItem = (
  supplierId: string,
  quotationId: string,
  options?: MutationOptions<SuccessResponse, UpdateQuotationItemVars>,
) => MutationResult<SuccessResponse, UpdateQuotationItemVars>;
export type UseRemoveQuotationItem = (
  supplierId: string,
  quotationId: string,
  options?: MutationOptions<SuccessResponse, string>,
) => MutationResult<SuccessResponse, string>;
// Posts a quotation to sites of the purchasing organization (none = the purchasing organization itself)
export type UsePostQuotation = (
  supplierId: string,
  quotationId: string,
  options?: MutationOptions<SuccessResponse, void>,
) => MutationResult<SuccessResponse, void>;
// Removes a quotation's posting at a site, or the purchasing organization's own (null)
export type UseRemoveQuotationPosting = (
  supplierId: string,
  quotationId: string,
  options?: MutationOptions<SuccessResponse, void>,
) => MutationResult<SuccessResponse, void>;

// The quotation a page is about
export interface QuotationRef {
  supplierId: string;
  quotationId: string;
}
