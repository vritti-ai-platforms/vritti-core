// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const PURCHASES_FEATURE = 'purchases';

export const SITE_PURCHASES = {
  featureCode: PURCHASES_FEATURE,
  view: 'site.purchases.view',
  add: 'site.purchases.add',
  edit: 'site.purchases.edit',
  // Withdraws a purchase the site raised, with a reason
  cancel: 'site.purchases.cancel',
  // Receives the purchasing organization's released items at the site, directly or with their invoice
  receive: 'site.purchases.receive',
  invoice: 'site.purchases.invoice',
  // What was done to a purchase and by whom
  activity: {
    view: 'site.purchases.activity.view',
  },
} as const;

export const PO_PURCHASES = {
  featureCode: PURCHASES_FEATURE,
  view: 'purchasing-org.purchases.view',
  add: 'purchasing-org.purchases.add',
  edit: 'purchasing-org.purchases.edit',
  delete: 'purchasing-org.purchases.delete',
  cancel: 'purchasing-org.purchases.cancel',
  approve: 'purchasing-org.purchases.approve',
  close: 'purchasing-org.purchases.close',
  // Chooses the suppliers of an item and how much each supplies
  allocate: 'purchasing-org.purchases.allocate',
  // Releases items for ordering, takes them back, and puts them on draft purchase orders
  release: 'purchasing-org.purchases.release',
  // The quotations requested for a purchase that requires them, and how they compare item by item
  quotations: {
    view: 'purchasing-org.purchases.quotations.view',
    add: 'purchasing-org.purchases.quotations.add',
    // Whether a purchase requires quotations, and how many
    edit: 'purchasing-org.purchases.quotations.edit',
  },
  // The purchasing rules of each site of the purchasing organization
  siteRules: {
    view: 'purchasing-org.purchases.site-rules.view',
    edit: 'purchasing-org.purchases.site-rules.edit',
  },
  // What was done to a purchase and by whom
  activity: {
    view: 'purchasing-org.purchases.activity.view',
  },
} as const;
