export const SalesInvoiceViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
} as const;

export type SalesInvoiceView = (typeof SalesInvoiceViewValues)[keyof typeof SalesInvoiceViewValues];
