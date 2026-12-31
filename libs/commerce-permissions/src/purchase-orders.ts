// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const PURCHASE_ORDERS_FEATURE = 'purchase-orders';

export const LE_PURCHASE_ORDERS = {
  featureCode: PURCHASE_ORDERS_FEATURE,
  view: 'le.purchase-orders.view',
  add: 'le.purchase-orders.add',
  edit: 'le.purchase-orders.edit',
  delete: 'le.purchase-orders.delete',
  // Approves or rejects an order, and takes an approved one back to draft
  approve: 'le.purchase-orders.approve',
  // Sends an order to its supplier, or confirms it
  send: 'le.purchase-orders.send',
  // Cancels an order, or what a line of one still has open
  cancel: 'le.purchase-orders.cancel',
  // Marks an order delivery completed: nothing more is expected
  complete: 'le.purchase-orders.complete',
  billing: {
    view: 'le.purchase-orders.billing.view',
  },
} as const;

export const SITE_PURCHASE_ORDERS = {
  featureCode: PURCHASE_ORDERS_FEATURE,
  view: 'site.purchase-orders.view',
  // Marks a purchase order delivery completed once the site has received what it will
  complete: 'site.purchase-orders.complete',
  billing: {
    view: 'site.purchase-orders.billing.view',
  },
} as const;

export const PO_PURCHASE_ORDERS = {
  featureCode: PURCHASE_ORDERS_FEATURE,
  view: 'purchasing-org.purchase-orders.view',
  add: 'purchasing-org.purchase-orders.add',
  edit: 'purchasing-org.purchase-orders.edit',
  delete: 'purchasing-org.purchase-orders.delete',
  // Approves or rejects an order, and takes an approved one back to draft
  approve: 'purchasing-org.purchase-orders.approve',
  // Sends an order to its supplier, or confirms it
  send: 'purchasing-org.purchase-orders.send',
  // Cancels an order, or what a line of one still has open
  cancel: 'purchasing-org.purchase-orders.cancel',
  // Marks an order delivery completed: nothing more is expected
  complete: 'purchasing-org.purchase-orders.complete',
  billing: {
    view: 'purchasing-org.purchase-orders.billing.view',
  },
} as const;
