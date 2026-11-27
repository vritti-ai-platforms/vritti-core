import { buildSlug } from '@vritti/quantum-ui/slug';
import type { SupplierBillingPath } from '@/components/supplier-billing/types';
import type { PurchaseSupplierBilling } from '@/schemas/purchases';
import { SupplierBillingStatusValues } from '@/schemas/supplier-billing';

// The purchases feature's root under a workspace
export function purchasesPath(workspace: string): string {
  return `${workspace}/purchases`;
}

// A purchase's page, from the workspace root
export function purchasePath(workspace: string, purchase: { id: string; purchaseNumber: string }): string {
  return `${purchasesPath(workspace)}/${buildSlug(purchase.purchaseNumber, purchase.id)}`;
}

// A purchase order's page, from the workspace root
export function purchaseOrderPath(workspace: string, order: { id: string; poNumber: string }): string {
  return `${workspace}/purchase-orders/${buildSlug(order.poNumber, order.id)}`;
}

// An inbound delivery's page, from the workspace root
export function inboundDeliveryPath(workspace: string, delivery: { id: string; deliveryNumber: string }): string {
  return `${workspace}/inbound-deliveries/${buildSlug(delivery.deliveryNumber, delivery.id)}`;
}

// A goods receipt's page, from the workspace root; a receipt only known by its id opens by it
export function goodsReceiptPath(workspace: string, receipt: { id: string; grNumber?: string }): string {
  return `${workspace}/goods-receipts/${receipt.grNumber ? buildSlug(receipt.grNumber, receipt.id) : receipt.id}`;
}

// A Receive with Invoice's screen, from the workspace root; an invoice only known by its id opens by it
export function receiveWithInvoicePath(workspace: string, invoice: { id: string; documentNumber?: string }): string {
  return `${purchasesPath(workspace)}/receive-with-invoices/${invoice.documentNumber ? buildSlug(invoice.documentNumber, invoice.id) : invoice.id}`;
}

// A supplier invoice of a purchase's supplier: a draft Receive with Invoice opens on its screen, where it is edited until
// posted; any other invoice where the workspace keeps its invoices
export function purchaseInvoicePath(
  workspace: string,
  invoicePath: SupplierBillingPath,
  invoice: PurchaseSupplierBilling,
  supplier: { supplierId: string; supplierName: string },
): string {
  return invoice.isReceiveWithInvoice && invoice.status === SupplierBillingStatusValues.DRAFT
    ? receiveWithInvoicePath(workspace, invoice)
    : `${workspace}/${invoicePath({ ...invoice, ...supplier })}`;
}

// A new direct receipt's screen, from the workspace root, for a supplier and, at the legal entity, a site
export function newDirectReceiptPath(workspace: string, prefill: { supplierId?: string; siteId?: string }): string {
  const params = new URLSearchParams();
  if (prefill.supplierId) params.set('supplierId', prefill.supplierId);
  if (prefill.siteId) params.set('siteId', prefill.siteId);
  const search = params.toString();
  return `${purchasesPath(workspace)}/direct-receipts/new${search ? `?${search}` : ''}`;
}
