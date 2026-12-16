import type { LeSalesInvoiceView } from '@/schemas/sales-invoices';

export const LE_SALES_INVOICES_KEY = ['commerce', 'le', 'sales-invoices'] as const;
export const LE_SALES_INVOICES_TABLE_KEY = [...LE_SALES_INVOICES_KEY, 'table'] as const;
export const LE_SALES_INVOICES_VIEW_TABLE_KEY = (view: LeSalesInvoiceView) =>
  [...LE_SALES_INVOICES_TABLE_KEY, view] as const;
export const LE_SALES_INVOICE_KEY = (id: string) => [...LE_SALES_INVOICES_KEY, id] as const;
