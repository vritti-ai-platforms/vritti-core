// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const INBOUND_DELIVERIES_FEATURE = 'inbound-deliveries';

export const LE_INBOUND_DELIVERIES = {
  featureCode: INBOUND_DELIVERIES_FEATURE,
  view: 'le.inbound-deliveries.view',
} as const;

export const SITE_INBOUND_DELIVERIES = {
  featureCode: INBOUND_DELIVERIES_FEATURE,
  view: 'site.inbound-deliveries.view',
  add: 'site.inbound-deliveries.add',
  edit: 'site.inbound-deliveries.edit',
  delete: 'site.inbound-deliveries.delete',
  cancel: 'site.inbound-deliveries.cancel',
} as const;
