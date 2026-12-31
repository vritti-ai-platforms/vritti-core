import { LE_SUPPLIER_BILLING } from '@vritti/commerce-permissions/supplier-billing';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { SupplierBillingBinding } from '@/components/supplier-billing/bindings';
import {
  useAddSupplierBillingLine,
  useCancelSupplierBilling,
  useCreateSupplierBilling,
  useDeleteSupplierBilling,
  useDownloadSupplierBillingPdf,
  useInvoiceableDeliveryCosts,
  useInvoiceableGoodsReceipts,
  useInvoiceableImports,
  useInvoiceableOrderLines,
  usePostSupplierBilling,
  useRefuseSupplierBillingLine,
  useReleaseSupplierBillingHold,
  useRemoveSupplierBillingLine,
  useSendSupplierBillingEmail,
  useSupplierBillingCounts,
  useUpdateSupplierBilling,
  useUpdateSupplierBillingLine,
} from '@/hooks/legal-entity/supplier-billing';
import { SupplierSelector } from '@/selectors/supplier';
import { supplierBillingPath } from '@/utils/featurePaths';

// The invoices of every site of the legal entity, which also cancels invoices and deletes drafts
export const binding: SupplierBillingBinding = {
  permissions: LE_SUPPLIER_BILLING,
  spansSites: true,
  invoicePath: (paths, invoice) => supplierBillingPath(paths, buildSlug(invoice.documentNumber, invoice.id)),
  listPath: '..',
  SupplierSelector: SupplierSelector,
  useCreateInvoice: useCreateSupplierBilling,
  useSupplierBillingCounts,
  useUpdateInvoice: useUpdateSupplierBilling,
  usePostInvoice: usePostSupplierBilling,
  useInvoiceableDeliveryCosts,
  useInvoiceableGoodsReceipts,
  useInvoiceableImports,
  useInvoiceableOrderLines,
  useAddLine: useAddSupplierBillingLine,
  useUpdateLine: useUpdateSupplierBillingLine,
  useRefuseLine: useRefuseSupplierBillingLine,
  useRemoveLine: useRemoveSupplierBillingLine,
  useReleaseHold: useReleaseSupplierBillingHold,
  useDownloadPdf: useDownloadSupplierBillingPdf,
  useSendEmail: useSendSupplierBillingEmail,
  removal: {
    permissions: LE_SUPPLIER_BILLING,
    useCancelInvoice: useCancelSupplierBilling,
    useDeleteInvoice: useDeleteSupplierBilling,
  },
};
