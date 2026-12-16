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

export const LE_SALES_INVOICE_VIEWS = ['ISSUED', 'RECEIVED', 'E_INVOICE_PENDING'] as const;
export type LeSalesInvoiceView = (typeof LE_SALES_INVOICE_VIEWS)[number];

export const LE_SALES_INVOICE_TABLE_SLUGS: Record<LeSalesInvoiceView, string> = {
  ISSUED: 'commerce-le-sales-invoices-issued',
  RECEIVED: 'commerce-le-sales-invoices-received',
  E_INVOICE_PENDING: 'commerce-le-sales-invoices-e-invoice-pending',
};

export const SALES_INVOICE_DOCUMENT_TYPES = ['INVOICE', 'CREDIT_NOTE'] as const;
export type SalesInvoiceDocumentType = (typeof SALES_INVOICE_DOCUMENT_TYPES)[number];

export const SALES_INVOICE_SOURCE_TYPES = ['STOCK_TRANSFER_ISSUE', 'STOCK_TRANSFER_RECEIPT'] as const;
export type SalesInvoiceSourceType = (typeof SALES_INVOICE_SOURCE_TYPES)[number];

export const SALES_INVOICE_PAYMENT_STATUSES = ['UNPAID', 'PARTIAL', 'PAID'] as const;
export type SalesInvoicePaymentStatus = (typeof SALES_INVOICE_PAYMENT_STATUSES)[number];

export const SETTLEMENT_METHODS = ['BANK_TRANSFER', 'NETTING'] as const;
export type SettlementMethod = (typeof SETTLEMENT_METHODS)[number];
