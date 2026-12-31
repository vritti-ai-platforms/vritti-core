// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const SUPPLIER_BILLING_FEATURE = 'supplier-billing';

export const LE_SUPPLIER_BILLING = {
  featureCode: SUPPLIER_BILLING_FEATURE,
  view: 'le.supplier-billing.view',
  add: 'le.supplier-billing.add',
  edit: 'le.supplier-billing.edit',
  delete: 'le.supplier-billing.delete',
  // Posts a draft invoice, which sets the final cost of the stock it bills
  post: 'le.supplier-billing.post',
  // Cancels an invoice, reversing what it posted
  cancel: 'le.supplier-billing.cancel',
  // Emails a self-invoice to the supplier
  send: 'le.supplier-billing.send',
  // What keeps an invoice from being paid: releasing one lets it be paid
  holds: {
    release: 'le.supplier-billing.holds.release',
  },
} as const;
