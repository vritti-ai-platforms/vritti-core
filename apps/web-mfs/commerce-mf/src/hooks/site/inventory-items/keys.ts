export const INVENTORY_ITEMS_KEY = ['commerce', 'inventory-items'] as const;
export const INVENTORY_ITEMS_STOCK_TABLE_KEY = ['commerce', 'inventory-items', 'stock-table'] as const;
export const INVENTORY_ITEM_CANDIDATES_TABLE_KEY = ['commerce', 'inventory-items', 'candidates-table'] as const;
export const SITE_VALUATION_DEFAULT_KEY = ['commerce', 'inventory-items', 'valuation-default'] as const;
export const INVENTORY_ITEM_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId] as const;
export const INVENTORY_ITEM_COUNTS_KEY = (inventoryItemId: string) =>
  [...INVENTORY_ITEM_KEY(inventoryItemId), 'counts'] as const;
export const INVENTORY_ITEM_SETUP_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'setup'] as const;
export const INVENTORY_ITEM_VALUATION_KEY = (inventoryItemId: string) =>
  [...INVENTORY_ITEM_SETUP_KEY(inventoryItemId), 'valuation'] as const;
export const INVENTORY_ITEM_QUANTS_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'quants'] as const;
export const INVENTORY_ITEM_LOTS_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'lots'] as const;
export const INVENTORY_ITEM_LOCATIONS_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'locations'] as const;
export const INVENTORY_ITEM_SOURCING_RULES_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'sourcing-rules'] as const;
export const INVENTORY_ITEM_SOURCING_RULES_PREVIEW_KEY = (inventoryItemId: string, kind: string, data: unknown) =>
  [...INVENTORY_ITEM_SOURCING_RULES_KEY(inventoryItemId), 'preview', kind, data] as const;
export const INVENTORY_ITEM_STOCKS_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'stocks'] as const;
export const INVENTORY_ITEM_PURCHASING_DATA_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'purchasing-data'] as const;
export const INVENTORY_ITEM_LEDGER_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'ledger'] as const;
export const INVENTORY_ITEM_PRICES_TABLE_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'prices', 'table'] as const;
export const INVENTORY_ITEM_PRICE_HISTORY_KEY = (inventoryItemId: string) =>
  ['commerce', 'inventory-items', inventoryItemId, 'prices', 'history'] as const;
