// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const STOCK_ADJUSTMENTS_FEATURE = 'stock-adjustments';

export const SITE_STOCK_ADJUSTMENTS = {
  featureCode: STOCK_ADJUSTMENTS_FEATURE,
  view: 'site.stock-adjustments.view',
  add: 'site.stock-adjustments.add',
  edit: 'site.stock-adjustments.edit',
  delete: 'site.stock-adjustments.delete',
  // Publishes the adjustment: its lines move the site's stock — opening stock lands at its locations at the unit cost, other adjustments change the quants they name
  publish: 'site.stock-adjustments.publish',
} as const;
