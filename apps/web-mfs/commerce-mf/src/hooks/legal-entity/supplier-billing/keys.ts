import type { InvoiceableGoodsReceiptsParams } from '@/schemas/supplier-billing';

export const LE_SUPPLIER_BILLING_KEY = ['commerce', 'le', 'supplier-billing'] as const;
export const LE_SUPPLIER_BILLING_TABLE_KEY = [...LE_SUPPLIER_BILLING_KEY, 'table'] as const;
export const LE_SUPPLIER_BILLING_DOCUMENT_KEY = (invoiceId: string) => [...LE_SUPPLIER_BILLING_KEY, invoiceId] as const;
export const LE_SUPPLIER_BILLING_COUNTS_KEY = (invoiceId: string) =>
  [...LE_SUPPLIER_BILLING_DOCUMENT_KEY(invoiceId), 'counts'] as const;
export const LE_INVOICEABLE_GOODS_RECEIPTS_KEY = (
  supplierId: string,
  siteId: string,
  params: InvoiceableGoodsReceiptsParams,
) => [...LE_SUPPLIER_BILLING_KEY, 'invoiceable-goods-receipts', supplierId, siteId, params] as const;

export const LE_PURCHASE_ORDER_BILLING_TABLE_KEY = (purchaseOrderId: string) =>
  [...LE_SUPPLIER_BILLING_KEY, 'purchase-orders', purchaseOrderId, 'table'] as const;
export const LE_INVOICEABLE_DELIVERY_COSTS_KEY = (invoiceId: string) =>
  [...LE_SUPPLIER_BILLING_DOCUMENT_KEY(invoiceId), 'invoiceable-delivery-costs'] as const;
export const LE_INVOICEABLE_IMPORTS_KEY = (invoiceId: string) =>
  [...LE_SUPPLIER_BILLING_DOCUMENT_KEY(invoiceId), 'invoiceable-imports'] as const;
export const LE_INVOICEABLE_ORDER_LINES_KEY = (supplierId: string, siteId: string) =>
  [...LE_SUPPLIER_BILLING_KEY, 'invoiceable-order-lines', supplierId, siteId] as const;
