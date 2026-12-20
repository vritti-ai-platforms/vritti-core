export const OUTBOUND_DELIVERIES_FEATURE = 'outbound-deliveries';

export const SITE_OUTBOUND_DELIVERIES = {
  featureCode: OUTBOUND_DELIVERIES_FEATURE,
  view: 'site.outbound-deliveries.view',
  add: 'site.outbound-deliveries.add',
  edit: 'site.outbound-deliveries.edit',
  undoPickList: 'site.outbound-deliveries.undo-pick-list',
  undoPacking: 'site.outbound-deliveries.undo-packing',
  cancelPickup: 'site.outbound-deliveries.cancel-pickup',
  packages: {
    view: 'site.outbound-deliveries.packages.view',
    add: 'site.outbound-deliveries.packages.add',
    edit: 'site.outbound-deliveries.packages.edit',
    delete: 'site.outbound-deliveries.packages.delete',
  },
} as const;
