import { CUSTOMER_BILLING_FEATURE } from '@vritti/commerce-permissions/customer-billing';
import { GOODS_RECEIPTS_FEATURE } from '@vritti/commerce-permissions/goods-receipts';
import { IMPORT_CONSIGNMENTS_FEATURE } from '@vritti/commerce-permissions/import-consignments';
import { INBOUND_DELIVERIES_FEATURE } from '@vritti/commerce-permissions/inbound-deliveries';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { OUTBOUND_DELIVERIES_FEATURE } from '@vritti/commerce-permissions/outbound-deliveries';
import { PURCHASE_ORDERS_FEATURE } from '@vritti/commerce-permissions/purchase-orders';
import { PURCHASES_FEATURE } from '@vritti/commerce-permissions/purchases';
import { QUOTATIONS_FEATURE } from '@vritti/commerce-permissions/quotations';
import { SUPPLIER_BILLING_FEATURE } from '@vritti/commerce-permissions/supplier-billing';
import { SUPPLIERS_FEATURE } from '@vritti/commerce-permissions/suppliers';
import type { useFeaturePaths } from '@vritti/platform-ui';
import { buildSlug } from '@vritti/quantum-ui/slug';

// Resolves a feature's path in the active workspace from the catalog, by feature code; undefined when the user holds no
// such feature there, so the link is left out
export type FeaturePaths = ReturnType<typeof useFeaturePaths>;

// Joins a record's slug, or its id when its number is unknown, with a path inside its page
function recordPath(number: string | undefined, id: string, inside?: string): string {
  const record = number ? buildSlug(number, id) : id;
  return inside ? `${record}/${inside}` : record;
}

// The purchases feature, or a path inside it
export function purchasesPath(paths: FeaturePaths, inside?: string): string | undefined {
  return paths(PURCHASES_FEATURE, inside);
}

// A purchase's page, or a path inside it
export function purchasePath(
  paths: FeaturePaths,
  purchase: { id: string; purchaseNumber: string },
  inside?: string,
): string | undefined {
  return paths(PURCHASES_FEATURE, recordPath(purchase.purchaseNumber, purchase.id, inside));
}

// A new direct receipt's screen, for a supplier and, at the legal entity, a site
export function newDirectReceiptPath(
  paths: FeaturePaths,
  prefill: { supplierId?: string; siteId?: string },
): string | undefined {
  const params = new URLSearchParams();
  if (prefill.supplierId) params.set('supplierId', prefill.supplierId);
  if (prefill.siteId) params.set('siteId', prefill.siteId);
  const search = params.toString();
  return paths(PURCHASES_FEATURE, `direct-receipts/new${search ? `?${search}` : ''}`);
}

// A Receive with Invoice's screen; an invoice only known by its id opens by it
export function receiveWithInvoicePath(
  paths: FeaturePaths,
  invoice: { id: string; documentNumber?: string },
): string | undefined {
  return paths(PURCHASES_FEATURE, `receive-with-invoices/${recordPath(invoice.documentNumber, invoice.id)}`);
}

// A purchase order's page
export function purchaseOrderPath(paths: FeaturePaths, order: { id: string; poNumber: string }): string | undefined {
  return paths(PURCHASE_ORDERS_FEATURE, recordPath(order.poNumber, order.id));
}

// The purchase orders feature, or a path inside it
export function purchaseOrdersPath(paths: FeaturePaths, inside?: string): string | undefined {
  return paths(PURCHASE_ORDERS_FEATURE, inside);
}

// An inbound delivery's page
export function inboundDeliveryPath(
  paths: FeaturePaths,
  delivery: { id: string; deliveryNumber: string },
): string | undefined {
  return paths(INBOUND_DELIVERIES_FEATURE, recordPath(delivery.deliveryNumber, delivery.id));
}

// An import consignment's page
export function importConsignmentPath(
  paths: FeaturePaths,
  consignment: { id: string; consignmentNumber: string },
): string | undefined {
  return paths(IMPORT_CONSIGNMENTS_FEATURE, recordPath(consignment.consignmentNumber, consignment.id));
}

// A goods receipt's page; a receipt only known by its id opens by it
export function goodsReceiptPath(paths: FeaturePaths, receipt: { id: string; grNumber?: string }): string | undefined {
  return paths(GOODS_RECEIPTS_FEATURE, recordPath(receipt.grNumber, receipt.id));
}

// The goods receipts feature, or a path inside it
export function goodsReceiptsPath(paths: FeaturePaths, inside?: string): string | undefined {
  return paths(GOODS_RECEIPTS_FEATURE, inside);
}

// A quotation's page
export function quotationPath(
  paths: FeaturePaths,
  quotation: { id: string; quotationNumber?: string },
): string | undefined {
  return paths(QUOTATIONS_FEATURE, recordPath(quotation.quotationNumber, quotation.id));
}

// The quotations feature, or a path inside it
export function quotationsPath(paths: FeaturePaths, inside?: string): string | undefined {
  return paths(QUOTATIONS_FEATURE, inside);
}

// A supplier's page, or a path inside it
export function supplierPath(
  paths: FeaturePaths,
  supplier: { supplierId: string; supplierName: string },
  inside?: string,
): string | undefined {
  return paths(SUPPLIERS_FEATURE, recordPath(supplier.supplierName, supplier.supplierId, inside));
}

// A supplier invoice in the supplier invoices feature, or that feature with a query string
export function supplierBillingPath(paths: FeaturePaths, inside?: string): string | undefined {
  return paths(SUPPLIER_BILLING_FEATURE, inside);
}

// The inventory items feature, or a path inside it
export function inventoryItemsPath(paths: FeaturePaths, inside?: string): string | undefined {
  return paths(SITE_INVENTORY_ITEMS.featureCode, inside);
}

// A customer invoice's page; an invoice only known by its id opens by it
export function customerBillingPath(
  paths: FeaturePaths,
  invoice: { id: string; invoiceNumber?: string },
): string | undefined {
  return paths(CUSTOMER_BILLING_FEATURE, recordPath(invoice.invoiceNumber, invoice.id));
}

// An outbound delivery's page at this site
export function outboundDeliveryPath(
  paths: FeaturePaths,
  delivery: { id: string; deliveryNumber: string },
): string | undefined {
  return paths(OUTBOUND_DELIVERIES_FEATURE, recordPath(delivery.deliveryNumber, delivery.id));
}
