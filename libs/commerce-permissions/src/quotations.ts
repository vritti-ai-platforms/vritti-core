// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const QUOTATIONS_FEATURE = 'quotations';

export const PO_QUOTATIONS = {
  featureCode: QUOTATIONS_FEATURE,
  view: 'purchasing-org.quotations.view',
  add: 'purchasing-org.quotations.add',
  edit: 'purchasing-org.quotations.edit',
  delete: 'purchasing-org.quotations.delete',
  // Makes the quotation's lines the purchasing organization's prices, and takes them back
  post: 'purchasing-org.quotations.post',
} as const;
