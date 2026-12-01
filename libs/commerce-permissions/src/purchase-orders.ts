export const LE_PURCHASE_ORDERS = {
  featureCode: 'purchase-orders',
  view: 'le.purchase-orders.view',
  add: 'le.purchase-orders.add',
  edit: 'le.purchase-orders.edit',
  delete: 'le.purchase-orders.delete',
  approve: 'le.purchase-orders.approve',
  billing: {
    view: 'le.purchase-orders.billing.view',
  },
} as const;

export const SITE_PURCHASE_ORDERS = {
  featureCode: 'purchase-orders',
  view: 'site.purchase-orders.view',
  // Marks a purchase order delivery completed once the site has received what it will
  edit: 'site.purchase-orders.edit',
  billing: {
    view: 'site.purchase-orders.billing.view',
  },
} as const;

export const PO_PURCHASE_ORDERS = {
  featureCode: 'purchase-orders',
  view: 'purchasing-org.purchase-orders.view',
  add: 'purchasing-org.purchase-orders.add',
  edit: 'purchasing-org.purchase-orders.edit',
  delete: 'purchasing-org.purchase-orders.delete',
  approve: 'purchasing-org.purchase-orders.approve',
  billing: {
    view: 'purchasing-org.purchase-orders.billing.view',
  },
} as const;
