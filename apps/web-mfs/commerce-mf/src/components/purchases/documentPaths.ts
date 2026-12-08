import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import type { PurchaseSupplierBilling } from '@/schemas/purchases';
import { SupplierBillingStatusValues } from '@/schemas/supplier-billing';
import { type FeaturePaths, receiveWithInvoicePath } from '@/utils/featurePaths';

// A supplier invoice of a purchase's supplier: a draft Receive with Invoice opens on its screen, where it is edited until
// posted; any other invoice where the workspace keeps its invoices
export function purchaseInvoicePath(
  paths: FeaturePaths,
  invoicePath: SupplierBillingPath,
  invoice: PurchaseSupplierBilling,
  supplier: { supplierId: string; supplierName: string },
): string | undefined {
  return invoice.isReceiveWithInvoice && invoice.status === SupplierBillingStatusValues.DRAFT
    ? receiveWithInvoicePath(paths, invoice)
    : invoicePath(paths, { ...invoice, ...supplier });
}
