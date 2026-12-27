// Legal entity stock valuation permission codes — MUST match the cloud catalog's authored codes exactly. `add` starts
// a period-end run, `edit` changes how the legal entity values its stock.
export const LE_STOCK_VALUATION = {
  featureCode: 'stock-valuation',
  view: 'le.stock-valuation.view',
  add: 'le.stock-valuation.add',
  edit: 'le.stock-valuation.edit',
} as const;
