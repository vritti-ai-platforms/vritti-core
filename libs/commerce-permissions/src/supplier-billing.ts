// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const SUPPLIER_BILLING_FEATURE = 'supplier-billing';

export const LE_SUPPLIER_BILLING = {
  featureCode: SUPPLIER_BILLING_FEATURE,
  view: 'le.supplier-billing.view',
  add: 'le.supplier-billing.add',
  edit: 'le.supplier-billing.edit',
  delete: 'le.supplier-billing.delete',
} as const;
