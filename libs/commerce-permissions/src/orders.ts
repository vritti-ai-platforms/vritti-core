export const SITE_ORDERS = {
  featureCode: 'orders',
  view: 'site.orders.view',
  add: 'site.orders.add',
  edit: 'site.orders.edit',
  cancel: 'site.orders.cancel',
  // Pauses an order that has not been handed over, or lifts the pause
  hold: 'site.orders.hold',
  payments: {
    view: 'site.orders.payments.view',
    add: 'site.orders.payments.add',
    edit: 'site.orders.payments.edit',
    delete: 'site.orders.payments.delete',
    refund: 'site.orders.payments.refund',
  },
} as const;
