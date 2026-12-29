import type { PurchaseOrderDetail } from '@/schemas/purchase-orders';
import type { FeaturePaths } from '@/utils/featurePaths';
import type {
  SupplierBillingPath,
  SupplierBillingPermissions,
  SupplierBillingRemovalPermissions,
  SupplierSelectorComponent,
  UseAddInvoiceLine,
  UseCreateInvoice,
  UseDownloadInvoicePdf,
  UseInvoiceAction,
  UseInvoiceableDeliveryCosts,
  UseInvoiceableGoodsReceipts,
  UseInvoiceableImports,
  UseInvoiceableOrderLines,
  UsePurchaseOrderBillingTable,
  UseRefuseInvoiceLine,
  UseReleaseInvoiceHold,
  UseRemoveInvoiceLine,
  UseSendInvoiceEmail,
  UseSupplierBillingCounts,
  UseUpdateInvoice,
  UseUpdateInvoiceLine,
} from './types';

export interface SupplierBillingListBinding {
  permissions: Pick<SupplierBillingPermissions, 'view' | 'add'>;
  spansSites: boolean;
  invoicePath: SupplierBillingPath;
}

export interface SupplierBillingCreateBinding {
  permissions: Pick<SupplierBillingPermissions, 'add'>;
  spansSites: boolean;
  invoicePath: SupplierBillingPath;
  SupplierSelector: SupplierSelectorComponent;
  useCreateInvoice: UseCreateInvoice;
}

export interface SupplierBillingBinding extends SupplierBillingListBinding, SupplierBillingCreateBinding {
  permissions: SupplierBillingPermissions;
  listPath: string;
  useSupplierBillingCounts: UseSupplierBillingCounts;
  useUpdateInvoice: UseUpdateInvoice;
  usePostInvoice: UseInvoiceAction;
  useInvoiceableGoodsReceipts: UseInvoiceableGoodsReceipts;
  useInvoiceableOrderLines: UseInvoiceableOrderLines;
  useInvoiceableDeliveryCosts: UseInvoiceableDeliveryCosts;
  useInvoiceableImports: UseInvoiceableImports;
  useAddLine: UseAddInvoiceLine;
  useUpdateLine: UseUpdateInvoiceLine;
  useRefuseLine: UseRefuseInvoiceLine;
  useRemoveLine: UseRemoveInvoiceLine;
  useReleaseHold: UseReleaseInvoiceHold;
  // A posted self-invoice is printed and emailed to its supplier
  useDownloadPdf: UseDownloadInvoicePdf;
  useSendEmail: UseSendInvoiceEmail;
  removal?: SupplierBillingRemovalBinding;
}

export interface PurchaseOrderSupplierBillingBinding extends SupplierBillingListBinding {
  newInvoicePath: (
    paths: FeaturePaths,
    purchaseOrder: Pick<PurchaseOrderDetail, 'supplierId' | 'supplierName' | 'siteId'>,
  ) => string | undefined;
  tableKey: (purchaseOrderId: string) => readonly unknown[];
  tableSlug: (purchaseOrderId: string) => string;
  useTable: UsePurchaseOrderBillingTable;
}

export interface SupplierBillingRemovalBinding {
  permissions: SupplierBillingRemovalPermissions;
  useCancelInvoice: UseInvoiceAction;
  useDeleteInvoice: UseInvoiceAction;
}
