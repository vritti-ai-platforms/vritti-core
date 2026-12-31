import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { SelectorFilterComponent } from '@vritti/quantum-ui/Select';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  CreateDirectReceiptPayload,
  CreatedDirectReceipt,
  DirectReceiptOpenLine,
  DirectReceiptOpenLinesQuery,
} from '@/schemas/direct-receipts';
import type {
  AddPurchaseAllocationPayload,
  AddPurchaseAllocationsFromPreferredPayload,
  AddPurchaseAllocationsFromQuotationPayload,
  AddPurchaseItemPayload,
  BulkAddPurchaseItemsPayload,
  BulkRemovePurchaseItemsPayload,
  CancelPurchasePayload,
  ChangePurchaseMinQuotationsPayload,
  ChangePurchaseNotesPayload,
  ClosePurchasePayload,
  CreatedPurchase,
  CreatedPurchaseItems,
  CreatedPurchaseRecord,
  CreatedPurchaseSupplierBilling,
  CreatePurchasePayload,
  CreatePurchaseSupplierBillingPayload,
  DisablePurchaseQuotationsPayload,
  EnablePurchaseQuotationsPayload,
  OrderListedPurchaseItemsPayload,
  PurchaseActions,
  PurchaseAllocationIdsPayload,
  PurchaseAllocationRef,
  PurchaseCounts,
  PurchaseDetail,
  PurchaseItemAllocationsTableResponse,
  PurchaseItemCandidatesTableResponse,
  PurchaseItemComparisonTableResponse,
  PurchaseItemCounts,
  PurchaseItemDocumentsTableResponse,
  PurchaseItemFacets,
  PurchaseItemIdsPayload,
  PurchaseItemListTableResponse,
  PurchaseItemOrderMultiple,
  PurchaseItemProgressSummary,
  PurchaseItemQuotesTableResponse,
  PurchaseItemRef,
  PurchaseItemSiteStock,
  PurchaseItemsTableResponse,
  PurchaseItemView,
  PurchaseProgressSummary,
  PurchaseQuotationsTableResponse,
  PurchaseRefPayload,
  PurchaseReleasePreview,
  PurchaseSupplierDocuments,
  PurchaseSupplierSummary,
  PurchasesTableResponse,
  RejectPurchasePayload,
  ReleaseListedPurchaseItemsPayload,
  ReleasePurchaseAllocationsPayload,
  ReleasePurchaseItemsPayload,
  RequestedPurchaseQuotation,
  RequestPurchaseQuotationPayload,
  SetItemSitePurchasingGroupVars,
  SetPurchaseItemsDefaultOrderDatePayload,
  SetPurchaseItemsNeededByPayload,
  UpdatePurchaseAllocationPayload,
  UpdatePurchaseItemPayload,
} from '@/schemas/purchases';
import type {
  CreatedReceiveWithInvoice,
  ReceiveWithInvoiceDetail,
  ReceiveWithInvoiceOpenLine,
  ReceiveWithInvoiceOpenLinesQuery,
  ReceiveWithInvoicePayload,
  UpdateReceiveWithInvoiceVars,
} from '@/schemas/receive-with-invoices';
import type { SourcingSupplierPicker, SupplierPicker } from '@/selectors/supplier';

// What every workspace that raises purchases may do: see them, raise one, change its items and notes, cancel it
export interface PurchaseRequestPermissions {
  view: string;
  add: string;
  edit: string;
  cancel: string;
  activity: { view: string };
}

// The codes that add, edit and remove a purchase's items, which each workspace's gateway checks differently
export interface PurchaseItemPermissions {
  add: string;
  edit: string;
  remove: string;
}

// What only the workspace that buys a purchase may do
export interface PurchaseProcessingPermissions {
  approve: string;
  // A site receives against released items and enters their invoices; a purchasing organization does neither
  receive?: string;
  invoice?: string;
  close: string;
  delete: string;
  allocate: string;
  release: string;
  quotations: { view: string; add: string; edit: string };
}

// What a site needs to receive released items and enter their invoices
export interface ReceivingPermissions {
  view: string;
  receive: string;
  invoice: string;
}

// The quotation a purchase links to, as far as the Quotations feature needs it to open the quotation
export interface PurchaseQuotationLink {
  supplierId: string;
  supplierName: string;
  quotationId: string;
  quotationNumber?: string;
}

export type PurchaseSupplierSelector = SupplierPicker;
export type PurchaseSourcingSupplierSelector = SourcingSupplierPicker;
export type PurchaseSupplierFilter = SelectorFilterComponent;

type Mutation<TData, TVars> = (
  options?: Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>,
) => UseMutationResult<TData, AxiosError, TVars>;

export type UsePurchasesTable = () => {
  data: PurchasesTableResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
};
export type UsePurchase = (id: string) => { data: PurchaseDetail };
export type UsePurchaseCounts = (id: string) => { data: PurchaseCounts | undefined; isLoading: boolean };
export type UsePurchaseProgress = (id: string) => { data: PurchaseProgressSummary | undefined; isLoading: boolean };
export type UsePurchaseActions = (id: string) => { data: PurchaseActions };
type TableQuery<T> = (id: string) => { data: T | undefined; isLoading: boolean; isFetching: boolean };
export type UsePurchaseItemsTable = TableQuery<PurchaseItemsTableResponse>;
export type UsePurchaseItemCandidatesTable = TableQuery<PurchaseItemCandidatesTableResponse>;
export type UsePurchaseItemComparison = TableQuery<PurchaseItemComparisonTableResponse>;
export type UsePurchaseQuotationsTable = TableQuery<PurchaseQuotationsTableResponse>;
export type UsePurchaseItemFacets = (id: string) => { data: PurchaseItemFacets | undefined; isLoading: boolean };
export type UsePurchaseSuppliers = (id: string) => {
  data: PurchaseSupplierSummary[] | undefined;
  isLoading: boolean;
};
export type UsePurchaseReleasePreview = (
  id: string,
  itemIds: string[],
) => { data: PurchaseReleasePreview | undefined; isLoading: boolean };
export type UsePurchaseAllocationReleasePreview = (
  id: string,
  allocationIds: string[],
) => { data: PurchaseReleasePreview | undefined; isLoading: boolean };
export type UsePurchaseDocuments = (id: string) => {
  data: PurchaseSupplierDocuments[] | undefined;
  isLoading: boolean;
};
export type UsePurchaseItem = (id: string, itemId: string) => { data: PurchaseItemView };
type ItemQuery<T> = (id: string, itemId: string) => { data: T | undefined; isLoading: boolean };
type ItemTableQuery<T> = (
  id: string,
  itemId: string,
) => { data: T | undefined; isLoading: boolean; isFetching: boolean };
export type UsePurchaseItemCounts = ItemQuery<PurchaseItemCounts>;
export type UsePurchaseItemProgress = ItemQuery<PurchaseItemProgressSummary>;
export type UsePurchaseItemSiteStock = ItemQuery<PurchaseItemSiteStock | null>;
export type UsePurchaseItemOrderMultiples = (
  id: string,
  itemId: string,
  supplierId: string | undefined,
) => { data: PurchaseItemOrderMultiple[] | undefined; isLoading: boolean };
export type UsePurchaseItemAllocationsTable = ItemTableQuery<PurchaseItemAllocationsTableResponse>;
export type UsePurchaseItemQuotesTable = ItemTableQuery<PurchaseItemQuotesTableResponse>;
export type UsePurchaseItemDocumentsTable = ItemTableQuery<PurchaseItemDocumentsTableResponse>;

export type UseCreatePurchase = Mutation<CreateResponse<CreatedPurchase>, CreatePurchasePayload>;
export type UseChangePurchaseNotes = Mutation<SuccessResponse, ChangePurchaseNotesPayload>;
export type UseEnablePurchaseQuotations = Mutation<SuccessResponse, EnablePurchaseQuotationsPayload>;
export type UseDisablePurchaseQuotations = Mutation<SuccessResponse, DisablePurchaseQuotationsPayload>;
export type UseChangePurchaseMinQuotations = Mutation<SuccessResponse, ChangePurchaseMinQuotationsPayload>;
export type UseCancelPurchase = Mutation<SuccessResponse, CancelPurchasePayload>;
export type UseSubmitPurchase = Mutation<SuccessResponse, PurchaseRefPayload>;
export type UseWithdrawPurchase = Mutation<SuccessResponse, PurchaseRefPayload>;
export type UseApprovePurchase = Mutation<SuccessResponse, PurchaseRefPayload>;
export type UseRejectPurchase = Mutation<SuccessResponse, RejectPurchasePayload>;
export type UseClosePurchase = Mutation<SuccessResponse, ClosePurchasePayload>;
export type UseDeletePurchase = Mutation<SuccessResponse, string>;

export type UseAddPurchaseItem = Mutation<CreateResponse<CreatedPurchaseRecord>, AddPurchaseItemPayload>;
export type UseBulkAddPurchaseItems = Mutation<CreateResponse<CreatedPurchaseItems>, BulkAddPurchaseItemsPayload>;
export type UseUpdatePurchaseItem = Mutation<SuccessResponse, UpdatePurchaseItemPayload>;
export type UseRemovePurchaseItem = Mutation<SuccessResponse, PurchaseItemRef>;
export type UseBulkRemovePurchaseItems = Mutation<SuccessResponse, BulkRemovePurchaseItemsPayload>;
export type UseSetPurchaseItemsDefaultOrderDate = Mutation<SuccessResponse, SetPurchaseItemsDefaultOrderDatePayload>;
export type UseSetPurchaseItemsNeededBy = Mutation<SuccessResponse, SetPurchaseItemsNeededByPayload>;

export type UseRequestPurchaseQuotation = Mutation<
  CreateResponse<RequestedPurchaseQuotation>,
  RequestPurchaseQuotationPayload
>;

export type UseAddPurchaseAllocation = Mutation<CreateResponse<CreatedPurchaseRecord>, AddPurchaseAllocationPayload>;
export type UseAddPurchaseAllocationsFromPreferred = Mutation<
  SuccessResponse,
  AddPurchaseAllocationsFromPreferredPayload
>;
export type UseAddPurchaseAllocationsFromQuotation = Mutation<
  SuccessResponse,
  AddPurchaseAllocationsFromQuotationPayload
>;
export type UseUpdatePurchaseAllocation = Mutation<SuccessResponse, UpdatePurchaseAllocationPayload>;
export type UseRemovePurchaseAllocation = Mutation<SuccessResponse, PurchaseAllocationRef>;

export type UseReleasePurchaseItems = Mutation<SuccessResponse, ReleasePurchaseItemsPayload>;
export type UseUnreleasePurchaseItems = Mutation<SuccessResponse, PurchaseItemIdsPayload>;
export type UseReleasePurchaseAllocations = Mutation<SuccessResponse, ReleasePurchaseAllocationsPayload>;
export type UseUnreleasePurchaseAllocations = Mutation<SuccessResponse, PurchaseAllocationIdsPayload>;

export type UsePurchaseItemListTable = () => {
  data: PurchaseItemListTableResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
};
export type UseReleaseListedPurchaseItems = Mutation<SuccessResponse, ReleaseListedPurchaseItemsPayload>;
export type UseOrderListedPurchaseItems = Mutation<SuccessResponse, OrderListedPurchaseItemsPayload>;
export type UseSetItemSitePurchasingGroup = Mutation<SuccessResponse, SetItemSitePurchasingGroupVars>;

export type UseCreatePurchaseSupplierBilling = Mutation<
  CreateResponse<CreatedPurchaseSupplierBilling>,
  CreatePurchaseSupplierBillingPayload
>;

export type UseReceiveWithInvoiceOpenLines = (query: ReceiveWithInvoiceOpenLinesQuery) => {
  data: ReceiveWithInvoiceOpenLine[] | undefined;
  isLoading: boolean;
};
export type UseReceiveWithInvoice = (invoiceId: string) => { data: ReceiveWithInvoiceDetail };
export type UseCreateReceiveWithInvoice = Mutation<
  CreateResponse<CreatedReceiveWithInvoice>,
  ReceiveWithInvoicePayload
>;
export type UseUpdateReceiveWithInvoice = Mutation<SuccessResponse, UpdateReceiveWithInvoiceVars>;
export type UseReceiveWithInvoiceAction = Mutation<SuccessResponse, string>;

export type UseDirectReceiptOpenLines = (query: DirectReceiptOpenLinesQuery) => {
  data: DirectReceiptOpenLine[] | undefined;
  isLoading: boolean;
};
export type UseCreateDirectReceipt = Mutation<CreateResponse<CreatedDirectReceipt>, CreateDirectReceiptPayload>;
