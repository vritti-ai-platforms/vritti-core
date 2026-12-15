// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const SALES_INVOICES_FEATURE = 'sales-invoices';

export const SITE_SALES_INVOICES = {
  featureCode: SALES_INVOICES_FEATURE,
  view: 'site.sales-invoices.view',
} as const;
