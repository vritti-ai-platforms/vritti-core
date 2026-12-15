import type { SalesInvoiceView } from '@/schemas/sales-invoices';

export const SALES_INVOICES_KEY = ['commerce', 'sales-invoices'] as const;
export const SALES_INVOICES_TABLE_KEY = [...SALES_INVOICES_KEY, 'table'] as const;
export const SALES_INVOICES_VIEW_TABLE_KEY = (view: SalesInvoiceView) => [...SALES_INVOICES_TABLE_KEY, view] as const;
export const SALES_INVOICE_KEY = (id: string) => [...SALES_INVOICES_KEY, id] as const;
