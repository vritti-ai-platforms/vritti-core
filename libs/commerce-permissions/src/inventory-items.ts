export const ORG_INVENTORY_ITEMS = {
  featureCode: 'inventory-items',
  view: 'org.inventory-items.view',
  add: 'org.inventory-items.add',
  edit: 'org.inventory-items.edit',
  delete: 'org.inventory-items.delete',
  uomConversions: {
    view: 'org.inventory-items.uom-conversions.view',
    add: 'org.inventory-items.uom-conversions.add',
    edit: 'org.inventory-items.uom-conversions.edit',
    delete: 'org.inventory-items.uom-conversions.delete',
  },
  mrp: {
    view: 'org.inventory-items.mrp.view',
    add: 'org.inventory-items.mrp.add',
    edit: 'org.inventory-items.mrp.edit',
    delete: 'org.inventory-items.mrp.delete',
  },
  storageTypes: {
    view: 'org.inventory-items.storage-types.view',
    add: 'org.inventory-items.storage-types.add',
    edit: 'org.inventory-items.storage-types.edit',
    delete: 'org.inventory-items.storage-types.delete',
  },
} as const;

export const LE_INVENTORY_ITEMS = {
  featureCode: 'inventory-items',
  view: 'le.inventory-items.view',
  // The sites that carry the item: add it to a site, change its replenishment there, block its purchasing, remove it
  sites: {
    view: 'le.inventory-items.sites.view',
    add: 'le.inventory-items.sites.add',
    edit: 'le.inventory-items.sites.edit',
    block: 'le.inventory-items.sites.block',
    delete: 'le.inventory-items.sites.delete',
  },
  // The legal entity's suppliers of the item: list them, and set the item up as another supplier's item
  suppliers: {
    view: 'le.inventory-items.suppliers.view',
    add: 'le.inventory-items.suppliers.add',
  },
  prices: {
    view: 'le.inventory-items.prices.view',
  },
  // MRP across the legal entity's buying screens (quotations, item prices): view shows it, edit lets it be entered.
  // Lock or drop these to switch MRP off for a legal entity.
  mrp: {
    view: 'le.inventory-items.mrp.view',
    edit: 'le.inventory-items.mrp.edit',
  },
} as const;

export const SITE_INVENTORY_ITEMS = {
  featureCode: 'inventory-items',
  view: 'site.inventory-items.view',
  // How this site carries the item: add it to the site, change its replenishment, remove it
  add: 'site.inventory-items.add',
  edit: 'site.inventory-items.edit',
  delete: 'site.inventory-items.delete',
  // Stops this site buying the item, or lets it buy again
  purchasingBlock: 'site.inventory-items.purchasing-block',
  // Sets the purchasing group that buys the item
  purchasingGroup: 'site.inventory-items.purchasing-group',
  // Changes the price control and price the site's stock of the item is worth
  valuation: {
    edit: 'site.inventory-items.valuation.edit',
  },
  prices: {
    view: 'site.inventory-items.prices.view',
  },
  // MRP across the site's buying screens (item prices, goods receipt lots): view shows it, edit lets it be entered
  mrp: {
    view: 'site.inventory-items.mrp.view',
    edit: 'site.inventory-items.mrp.edit',
  },
  locations: {
    view: 'site.inventory-items.locations.view',
    add: 'site.inventory-items.locations.add',
    edit: 'site.inventory-items.locations.edit',
    delete: 'site.inventory-items.locations.delete',
  },
  // Each supplier's price, lead time and minimum order for the item in a purchasing org serving the site: view shows them,
  // edit sets the site's own lead time and minimum order
  purchasingData: {
    view: 'site.inventory-items.purchasing-data.view',
    edit: 'site.inventory-items.purchasing-data.edit',
  },
  // Which suppliers the site may, should or must not buy the item from
  sourcingRules: {
    view: 'site.inventory-items.sourcing-rules.view',
    add: 'site.inventory-items.sourcing-rules.add',
    edit: 'site.inventory-items.sourcing-rules.edit',
    delete: 'site.inventory-items.sourcing-rules.delete',
  },
} as const;
