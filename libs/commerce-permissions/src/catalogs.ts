// Catalogs permission codes — MUST match the cloud catalog's authored codes exactly.
export const SO_CATALOGS = {
  featureCode: 'catalogs',
  view: 'sales-org.catalogs.view',
  add: 'sales-org.catalogs.add',
  edit: 'sales-org.catalogs.edit',
  delete: 'sales-org.catalogs.delete',
  toggle: 'sales-org.catalogs.toggle',
  // What a storefront reads: the catalog's listings with their prices
  storefront: 'sales-org.catalogs.storefront',
  listings: {
    view: 'sales-org.catalogs.listings.view',
    add: 'sales-org.catalogs.listings.add',
    edit: 'sales-org.catalogs.listings.edit',
    toggle: 'sales-org.catalogs.listings.toggle',
    delete: 'sales-org.catalogs.listings.delete',
  },
  priceRecords: {
    view: 'sales-org.catalogs.price-records.view',
    add: 'sales-org.catalogs.price-records.add',
    edit: 'sales-org.catalogs.price-records.edit',
    delete: 'sales-org.catalogs.price-records.delete',
  },
  priceListMembers: {
    view: 'sales-org.catalogs.price-list-members.view',
    add: 'sales-org.catalogs.price-list-members.add',
    delete: 'sales-org.catalogs.price-list-members.delete',
  },
} as const;
