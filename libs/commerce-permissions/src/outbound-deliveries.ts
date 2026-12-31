export const OUTBOUND_DELIVERIES_FEATURE = 'outbound-deliveries';

export const SITE_OUTBOUND_DELIVERIES = {
  featureCode: OUTBOUND_DELIVERIES_FEATURE,
  view: 'site.outbound-deliveries.view',
  edit: 'site.outbound-deliveries.edit',
  undoPickList: 'site.outbound-deliveries.undo-pick-list',
  undoPacking: 'site.outbound-deliveries.undo-packing',
  // Takes a delivery to another of our sites back after it left
  takeBack: 'site.outbound-deliveries.take-back',
  // The courier that collects the delivery
  pickup: {
    book: 'site.outbound-deliveries.pickup.book',
    cancel: 'site.outbound-deliveries.pickup.cancel',
  },
  packages: {
    view: 'site.outbound-deliveries.packages.view',
    add: 'site.outbound-deliveries.packages.add',
    edit: 'site.outbound-deliveries.packages.edit',
    delete: 'site.outbound-deliveries.packages.delete',
  },
} as const;
