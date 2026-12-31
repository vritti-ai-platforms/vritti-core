import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type { InvoiceableDeliveryCost } from '@/schemas/delivery-costs';
import type {
  AddSupplierBillingLineVars,
  CreateSupplierBillingPayload,
  InvoiceableGoodsReceipt,
  InvoiceableGoodsReceiptsParams,
  InvoiceableImports,
  InvoiceableOrderLine,
  RefuseSupplierBillingLineVars,
  ReleaseSupplierBillingHoldVars,
  RemoveSupplierBillingLineVars,
  SendSupplierBillingEmailVars,
  SupplierBilling,
  SupplierBillingCounts,
  SupplierBillingRef,
  SupplierBillingTableResponse,
  UpdateSupplierBillingLineVars,
  UpdateSupplierBillingVars,
} from '@/schemas/supplier-billing';
import type { SupplierPicker } from '@/selectors/supplier';
import type { FeaturePaths } from '@/utils/featurePaths';

export interface SupplierBillingPermissions {
  view: string;
  add: string;
  edit: string;
  post: string;
  send: string;
  holds: { release: string };
}

export interface SupplierBillingRemovalPermissions {
  cancel: string;
  delete: string;
}

export type SupplierBillingLink = Pick<SupplierBilling, 'id' | 'documentNumber' | 'supplierId' | 'supplierName'>;

// Where a supplier invoice opens in the workspace, resolved from the catalog; undefined when the user can't open it there
export type SupplierBillingPath = (paths: FeaturePaths, invoice: SupplierBillingLink) => string | undefined;

export type SupplierSelectorComponent = SupplierPicker;

export type UsePurchaseOrderBillingTable = (purchaseOrderId: string) => {
  data: SupplierBillingTableResponse | undefined;
  isLoading: boolean;
};

export type UseInvoiceableGoodsReceipts = (
  invoice: SupplierBillingRef,
  params: InvoiceableGoodsReceiptsParams,
) => { data: InvoiceableGoodsReceipt[] | undefined; isLoading: boolean };

export type UseInvoiceableOrderLines = (invoice: SupplierBillingRef) => {
  data: InvoiceableOrderLine[] | undefined;
  isLoading: boolean;
};

export type UseInvoiceableDeliveryCosts = (invoice: SupplierBillingRef) => {
  data: InvoiceableDeliveryCost[] | undefined;
  isLoading: boolean;
};

export type UseInvoiceableImports = (invoice: SupplierBillingRef) => {
  data: InvoiceableImports | undefined;
  isLoading: boolean;
};

export type UseSupplierBillingCounts = (invoice: SupplierBillingRef) => {
  data: SupplierBillingCounts | undefined;
  isLoading: boolean;
};

export type SupplierBillingMutationOptions<TData, TVars> = Omit<
  UseMutationOptions<TData, AxiosError, TVars>,
  'mutationFn'
>;
type Mutation<TData, TVars> = (
  options?: SupplierBillingMutationOptions<TData, TVars>,
) => UseMutationResult<TData, AxiosError, TVars>;

export type UseCreateInvoice = Mutation<SupplierBilling, CreateSupplierBillingPayload>;
export type UseUpdateInvoice = Mutation<SuccessResponse, UpdateSupplierBillingVars>;
export type UseInvoiceAction = Mutation<SuccessResponse, SupplierBillingRef>;
export type UseDownloadInvoicePdf = Mutation<Blob, SupplierBillingRef>;
export type UseSendInvoiceEmail = Mutation<SuccessResponse, SendSupplierBillingEmailVars>;
export type UseAddInvoiceLine = Mutation<SuccessResponse, AddSupplierBillingLineVars>;
export type UseUpdateInvoiceLine = Mutation<SuccessResponse, UpdateSupplierBillingLineVars>;
export type UseRefuseInvoiceLine = Mutation<SuccessResponse, RefuseSupplierBillingLineVars>;
export type UseRemoveInvoiceLine = Mutation<SuccessResponse, RemoveSupplierBillingLineVars>;
export type UseReleaseInvoiceHold = Mutation<SuccessResponse, ReleaseSupplierBillingHoldVars>;
