// Catalogs permission codes — MUST match the cloud catalog's authored codes exactly.
export const SO_CATALOGS = {
  featureCode: 'catalogs',
  view: 'so.catalogs.view',
  add: 'so.catalogs.add',
  edit: 'so.catalogs.edit',
  delete: 'so.catalogs.delete',
  toggle: 'so.catalogs.toggle',
  // What a storefront reads: the catalog's listings with their prices
  storefront: 'so.catalogs.storefront',
  listings: {
    view: 'so.catalogs.listings.view',
    add: 'so.catalogs.listings.add',
    edit: 'so.catalogs.listings.edit',
    delete: 'so.catalogs.listings.delete',
  },
  priceRecords: {
    view: 'so.catalogs.price-records.view',
    add: 'so.catalogs.price-records.add',
    edit: 'so.catalogs.price-records.edit',
    delete: 'so.catalogs.price-records.delete',
  },
  priceListMembers: {
    view: 'so.catalogs.price-list-members.view',
    add: 'so.catalogs.price-list-members.add',
    delete: 'so.catalogs.price-list-members.delete',
  },
} as const;
