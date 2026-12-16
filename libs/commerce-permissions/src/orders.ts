export const SITE_ORDERS = {
  featureCode: 'orders',
  view: 'site.orders.view',
  add: 'site.orders.add',
  edit: 'site.orders.edit',
  undoPickList: 'site.orders.undo-pick-list',
  undoPacking: 'site.orders.undo-packing',
  cancelPickup: 'site.orders.cancel-pickup',
  payments: {
    view: 'site.orders.payments.view',
    add: 'site.orders.payments.add',
    edit: 'site.orders.payments.edit',
    delete: 'site.orders.payments.delete',
    refund: 'site.orders.payments.refund',
  },
  packages: {
    view: 'site.orders.packages.view',
    add: 'site.orders.packages.add',
    edit: 'site.orders.packages.edit',
    delete: 'site.orders.packages.delete',
  },
} as const;
