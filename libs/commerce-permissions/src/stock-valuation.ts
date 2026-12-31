// Legal entity stock valuation permission codes — MUST match the cloud catalog's authored codes exactly.
export const LE_STOCK_VALUATION = {
  featureCode: 'stock-valuation',
  view: 'le.stock-valuation.view',
  // The period-end runs that value a site's stock
  runs: {
    add: 'le.stock-valuation.runs.add',
  },
  // How the legal entity values its stock
  settings: {
    edit: 'le.stock-valuation.settings.edit',
  },
} as const;
