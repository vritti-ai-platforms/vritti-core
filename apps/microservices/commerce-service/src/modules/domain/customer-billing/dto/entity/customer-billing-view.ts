export const CustomerBillingViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
  E_INVOICE_PENDING: 'E_INVOICE_PENDING',
} as const;

export type CustomerBillingView = (typeof CustomerBillingViewValues)[keyof typeof CustomerBillingViewValues];
