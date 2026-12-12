import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { ReceivingBinding } from '@/components/purchases/bindings';
import {
  useCreateDirectReceipt,
  useCreatePurchaseSupplierBilling,
  useCreateReceiveWithInvoice,
  useDirectReceiptOpenLines,
  useDiscardReceiveWithInvoice,
  usePostReceiveWithInvoice,
  useReceiveWithInvoice,
  useReceiveWithInvoiceOpenLines,
  useUpdateReceiveWithInvoice,
} from '@/hooks/site/purchases';
import { SiteSupplierSelector } from '@/selectors/site-supplier';
import { SupplierFilter } from '@/selectors/supplier';
import { supplierPath } from '@/utils/featurePaths';

// What the session site receives against the purchasing organization's released items: goods received directly, goods
// that come with their invoice, and a supplier invoice for what was received
export const binding: ReceivingBinding = {
  permissions: SITE_PURCHASES,
  spansSites: false,
  SupplierSelector: SiteSupplierSelector,
  SupplierFilter,
  // A site's invoices live under their supplier
  invoicePath: (paths, invoice) =>
    supplierPath(paths, invoice, `billing/${buildSlug(invoice.documentNumber, invoice.id)}`),
  mrpEditPermission: SITE_INVENTORY_ITEMS.mrp.edit,
  useCreateSupplierBilling: useCreatePurchaseSupplierBilling,
  receiveWithInvoices: {
    useOpenLines: useReceiveWithInvoiceOpenLines,
    useReceiveWithInvoice,
    useCreate: useCreateReceiveWithInvoice,
    useUpdate: useUpdateReceiveWithInvoice,
    usePost: usePostReceiveWithInvoice,
    useDiscard: useDiscardReceiveWithInvoice,
  },
  directReceipts: {
    useOpenLines: useDirectReceiptOpenLines,
    useCreate: useCreateDirectReceipt,
  },
};
