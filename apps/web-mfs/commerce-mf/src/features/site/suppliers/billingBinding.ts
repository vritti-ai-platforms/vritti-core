import { SITE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { SupplierBillingBinding } from '@/components/supplier-billing/bindings';
import {
  useAddSupplierBillingLine,
  useCreateSupplierBilling,
  useDownloadSupplierBillingPdf,
  useInvoiceableGoodsReceipts,
  usePostSupplierBilling,
  useReleaseSupplierBillingHold,
  useRemoveSupplierBillingLine,
  useSendSupplierBillingEmail,
  useSupplierBillingCounts,
  useUpdateSupplierBilling,
  useUpdateSupplierBillingLine,
} from '@/hooks/site/supplier-billing';
import { EnrolledSiteSupplierSelector } from '@/selectors/site-supplier';

// The supplier's invoices at the session site; the site enters, edits, posts and releases holds on them but never
// cancels or deletes
export const billingBinding: SupplierBillingBinding = {
  permissions: {
    view: SITE_SUPPLIERS.billing.view,
    add: SITE_SUPPLIERS.billing.add,
    edit: SITE_SUPPLIERS.billing.edit,
  },
  spansSites: false,
  // The supplier route is `<supplier>`, so an invoice's page is `billing/<number~id>` below it
  invoicePath: (invoice) => `billing/${buildSlug(invoice.documentNumber, invoice.id)}`,
  listPath: '../..',
  SupplierSelector: EnrolledSiteSupplierSelector<never>,
  useCreateInvoice: useCreateSupplierBilling,
  useSupplierBillingCounts,
  useUpdateInvoice: useUpdateSupplierBilling,
  usePostInvoice: usePostSupplierBilling,
  useInvoiceableGoodsReceipts,
  useAddLine: useAddSupplierBillingLine,
  useUpdateLine: useUpdateSupplierBillingLine,
  useRemoveLine: useRemoveSupplierBillingLine,
  useReleaseHold: useReleaseSupplierBillingHold,
  useDownloadPdf: useDownloadSupplierBillingPdf,
  useSendEmail: useSendSupplierBillingEmail,
};
