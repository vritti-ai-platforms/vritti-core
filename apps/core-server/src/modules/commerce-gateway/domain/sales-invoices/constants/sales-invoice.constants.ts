export const SALES_INVOICE_VIEWS = ['ISSUED', 'RECEIVED'] as const;
export type SalesInvoiceView = (typeof SALES_INVOICE_VIEWS)[number];
export const SalesInvoiceViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
} as const satisfies Record<SalesInvoiceView, SalesInvoiceView>;

export const SALES_INVOICE_TABLE_SLUGS: Record<SalesInvoiceView, string> = {
  ISSUED: 'commerce-site-sales-invoices-issued',
  RECEIVED: 'commerce-site-sales-invoices-received',
};

export const SALES_INVOICE_DOCUMENT_TYPES = ['INVOICE', 'CREDIT_NOTE'] as const;
export type SalesInvoiceDocumentType = (typeof SALES_INVOICE_DOCUMENT_TYPES)[number];

export const SALES_INVOICE_SOURCE_TYPES = ['STOCK_TRANSFER_ISSUE'] as const;
export type SalesInvoiceSourceType = (typeof SALES_INVOICE_SOURCE_TYPES)[number];
