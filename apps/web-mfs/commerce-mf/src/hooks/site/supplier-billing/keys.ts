import type { InvoiceableGoodsReceiptsParams } from '@/schemas/supplier-billing';

export const SITE_SUPPLIER_BILLING_KEY = ['commerce', 'site', 'supplier-billing'] as const;

export const SITE_SUPPLIER_BILLING_TABLE_KEY = (supplierId: string) =>
  [...SITE_SUPPLIER_BILLING_KEY, 'suppliers', supplierId, 'table'] as const;
export const SITE_SUPPLIER_BILLING_DOCUMENT_KEY = (supplierId: string, invoiceId: string) =>
  [...SITE_SUPPLIER_BILLING_KEY, 'suppliers', supplierId, invoiceId] as const;
export const SITE_SUPPLIER_BILLING_COUNTS_KEY = (supplierId: string, invoiceId: string) =>
  [...SITE_SUPPLIER_BILLING_DOCUMENT_KEY(supplierId, invoiceId), 'counts'] as const;
export const SITE_INVOICEABLE_GOODS_RECEIPTS_KEY = (supplierId: string, params: InvoiceableGoodsReceiptsParams) =>
  [...SITE_SUPPLIER_BILLING_KEY, 'suppliers', supplierId, 'invoiceable-goods-receipts', params] as const;

export const SITE_PURCHASE_ORDER_BILLING_TABLE_KEY = (purchaseOrderId: string) =>
  [...SITE_SUPPLIER_BILLING_KEY, 'purchase-orders', purchaseOrderId, 'table'] as const;
