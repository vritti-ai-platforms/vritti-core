export const LE_STOCK_VALUATION_KEY = ['commerce', 'le', 'stock-valuation'] as const;
export const LE_VALUATION_SETTINGS_KEY = [...LE_STOCK_VALUATION_KEY, 'settings'] as const;
export const LE_VALUATION_RUNS_KEY = [...LE_STOCK_VALUATION_KEY, 'runs'] as const;
export const LE_VALUATION_RUNS_TABLE_KEY = [...LE_VALUATION_RUNS_KEY, 'table'] as const;

export function valuationRunKey(id: string) {
  return [...LE_VALUATION_RUNS_KEY, id] as const;
}

export function valuationRunItemsTableKey(id: string) {
  return [...LE_VALUATION_RUNS_KEY, id, 'items', 'table'] as const;
}
