export const SalesInvoiceViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
  E_INVOICE_PENDING: 'E_INVOICE_PENDING',
} as const;

export type SalesInvoiceView = (typeof SalesInvoiceViewValues)[keyof typeof SalesInvoiceViewValues];
