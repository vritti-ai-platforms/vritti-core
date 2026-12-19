export const CUSTOMER_BILLING_VIEWS = ['ISSUED', 'RECEIVED'] as const;
export type CustomerBillingView = (typeof CUSTOMER_BILLING_VIEWS)[number];
export const CustomerBillingViewValues = {
  ISSUED: 'ISSUED',
  RECEIVED: 'RECEIVED',
} as const satisfies Record<CustomerBillingView, CustomerBillingView>;

export const CUSTOMER_BILLING_TABLE_SLUGS: Record<CustomerBillingView, string> = {
  ISSUED: 'commerce-site-customer-billing-issued',
  RECEIVED: 'commerce-site-customer-billing-received',
};

export const LE_CUSTOMER_BILLING_VIEWS = ['ISSUED', 'RECEIVED', 'E_INVOICE_PENDING'] as const;
export type LeCustomerBillingView = (typeof LE_CUSTOMER_BILLING_VIEWS)[number];

export const LE_CUSTOMER_BILLING_TABLE_SLUGS: Record<LeCustomerBillingView, string> = {
  ISSUED: 'commerce-le-customer-billing-issued',
  RECEIVED: 'commerce-le-customer-billing-received',
  E_INVOICE_PENDING: 'commerce-le-customer-billing-e-invoice-pending',
};

export const CUSTOMER_BILLING_DOCUMENT_TYPES = ['INVOICE', 'CREDIT_NOTE'] as const;
export type CustomerBillingDocumentType = (typeof CUSTOMER_BILLING_DOCUMENT_TYPES)[number];

export const CUSTOMER_BILLING_LINE_TYPES = ['ITEM', 'CHARGE'] as const;
export type CustomerBillingLineType = (typeof CUSTOMER_BILLING_LINE_TYPES)[number];

export const CUSTOMER_BILLING_PAYMENT_STATUSES = ['UNPAID', 'PARTIAL', 'PAID'] as const;
export type CustomerBillingPaymentStatus = (typeof CUSTOMER_BILLING_PAYMENT_STATUSES)[number];

export const SETTLEMENT_METHODS = ['BANK_TRANSFER', 'NETTING'] as const;
export type SettlementMethod = (typeof SETTLEMENT_METHODS)[number];
