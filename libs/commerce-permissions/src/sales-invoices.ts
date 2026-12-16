// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const SALES_INVOICES_FEATURE = 'sales-invoices';

export const SITE_SALES_INVOICES = {
  featureCode: SALES_INVOICES_FEATURE,
  view: 'site.sales-invoices.view',
} as const;

export const LE_SALES_INVOICES = {
  featureCode: SALES_INVOICES_FEATURE,
  view: 'le.sales-invoices.view',
  // Enters the tax authority's e-invoice reference on an invoice or credit note
  edit: 'le.sales-invoices.edit',
  // What another of our companies paid against an invoice
  settlements: {
    view: 'le.sales-invoices.settlements.view',
    add: 'le.sales-invoices.settlements.add',
  },
} as const;

// What each of the organization's legal entities owes the others on their invoices
export const ORG_SALES_INVOICES = {
  featureCode: SALES_INVOICES_FEATURE,
  view: 'org.sales-invoices.view',
} as const;
