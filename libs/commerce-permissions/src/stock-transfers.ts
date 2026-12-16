// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const STOCK_TRANSFERS_FEATURE = 'stock-transfers';

export const SITE_STOCK_TRANSFERS = {
  featureCode: STOCK_TRANSFERS_FEATURE,
  view: 'site.stock-transfers.view',
  add: 'site.stock-transfers.add',
  edit: 'site.stock-transfers.edit',
  delete: 'site.stock-transfers.delete',
  // Sends a draft transfer to the supplying site
  request: 'site.stock-transfers.request',
  // Issues stock the supplying site holds against the transfers addressed to it
  issue: 'site.stock-transfers.issue',
  // Receives what is in transit to the site, or writes it off
  receive: 'site.stock-transfers.receive',
} as const;

export const ORG_STOCK_TRANSFERS = {
  featureCode: STOCK_TRANSFERS_FEATURE,
  // The transport document rules: which document a consignment between sites travels with, by where it is sent from
  settings: {
    view: 'org.stock-transfers.settings.view',
    edit: 'org.stock-transfers.settings.edit',
  },
} as const;

export const PO_STOCK_TRANSFERS = {
  featureCode: STOCK_TRANSFERS_FEATURE,
  view: 'purchasing-org.stock-transfers.view',
  // Sends a draft transfer raised by a release to the supplying site
  request: 'purchasing-org.stock-transfers.request',
  // Cancels a transfer nothing of which is issued, taking its allocations back
  delete: 'purchasing-org.stock-transfers.delete',
} as const;
