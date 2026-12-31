// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const CUSTOMER_BILLING_FEATURE = 'customer-billing';

export const SITE_CUSTOMER_BILLING = {
  featureCode: CUSTOMER_BILLING_FEATURE,
  view: 'site.customer-billing.view',
} as const;

export const LE_CUSTOMER_BILLING = {
  featureCode: CUSTOMER_BILLING_FEATURE,
  view: 'le.customer-billing.view',
  // Enters the tax authority's e-invoice reference on an invoice or credit note
  eInvoice: {
    edit: 'le.customer-billing.e-invoice.edit',
  },
  // What another of our companies paid against an invoice
  settlements: {
    view: 'le.customer-billing.settlements.view',
    add: 'le.customer-billing.settlements.add',
  },
} as const;

// What each of the organization's legal entities owes the others on their invoices
export const ORG_CUSTOMER_BILLING = {
  featureCode: CUSTOMER_BILLING_FEATURE,
  view: 'org.customer-billing.view',
} as const;
