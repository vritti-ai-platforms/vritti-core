export const SITE_PURCHASES = {
  featureCode: 'purchases',
  view: 'site.purchases.view',
  // Receives the purchasing organization's released items at the site, directly or with their invoice
  receive: 'site.purchases.receive',
  invoice: 'site.purchases.invoice',
} as const;

export const PO_PURCHASES = {
  featureCode: 'purchases',
  view: 'purchasing-org.purchases.view',
  add: 'purchasing-org.purchases.add',
  edit: 'purchasing-org.purchases.edit',
  delete: 'purchasing-org.purchases.delete',
  approve: 'purchasing-org.purchases.approve',
  close: 'purchasing-org.purchases.close',
  // The quotations requested for a purchase that requires them, and how they compare item by item
  quotations: {
    view: 'purchasing-org.purchases.quotations.view',
    add: 'purchasing-org.purchases.quotations.add',
  },
  // The purchasing rules of each site of the purchasing organization
  settings: {
    view: 'purchasing-org.purchases.settings.view',
    edit: 'purchasing-org.purchases.settings.edit',
  },
} as const;
