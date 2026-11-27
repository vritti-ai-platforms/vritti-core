import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { SelectProps } from '@vritti/quantum-ui/Select';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import type { AxiosError } from 'axios';
import type { ComponentType } from 'react';
import type {
  AddSupplierBillingLineVars,
  CreateSupplierBillingPayload,
  InvoiceableGoodsReceipt,
  InvoiceableGoodsReceiptsParams,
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

export interface SupplierBillingPermissions {
  view: string;
  add: string;
  edit: string;
}

export interface SupplierBillingRemovalPermissions {
  cancel: string;
  delete: string;
}

export type SupplierBillingLink = Pick<SupplierBilling, 'id' | 'documentNumber' | 'supplierId' | 'supplierName'>;

export type SupplierBillingPath = (invoice: SupplierBillingLink) => string;

export type SupplierSelectorComponent = ComponentType<DistributiveOmit<SelectProps, 'optionsEndpoint'>>;

export type UsePurchaseOrderBillingTable = (purchaseOrderId: string) => {
  data: SupplierBillingTableResponse | undefined;
  isLoading: boolean;
};

export type UseInvoiceableGoodsReceipts = (
  invoice: SupplierBillingRef,
  params: InvoiceableGoodsReceiptsParams,
) => { data: InvoiceableGoodsReceipt[] | undefined; isLoading: boolean };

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
export type UseRemoveInvoiceLine = Mutation<SuccessResponse, RemoveSupplierBillingLineVars>;
export type UseReleaseInvoiceHold = Mutation<SuccessResponse, ReleaseSupplierBillingHoldVars>;
