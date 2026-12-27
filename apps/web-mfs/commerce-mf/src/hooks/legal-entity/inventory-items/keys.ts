export const LE_INVENTORY_ITEMS_KEY = ['commerce', 'le', 'inventory-items'] as const;
export const LE_INVENTORY_ITEMS_TABLE_KEY = [...LE_INVENTORY_ITEMS_KEY, 'table'] as const;
export const LE_INVENTORY_ITEM_KEY = (id: string) => [...LE_INVENTORY_ITEMS_KEY, id] as const;
export const LE_INVENTORY_ITEM_COUNTS_KEY = (id: string) => [...LE_INVENTORY_ITEM_KEY(id), 'counts'] as const;
export const LE_INVENTORY_ITEM_SUPPLIERS_TABLE_KEY = (id: string) =>
  [...LE_INVENTORY_ITEM_KEY(id), 'suppliers', 'table'] as const;
export const LE_INVENTORY_ITEM_PRICE_HISTORY_KEY = (id: string) =>
  [...LE_INVENTORY_ITEM_KEY(id), 'prices', 'history'] as const;
export const LE_INVENTORY_ITEM_PRICES_TABLE_KEY = (id: string) =>
  [...LE_INVENTORY_ITEM_KEY(id), 'prices', 'table'] as const;
export const LE_INVENTORY_ITEM_MRP_KEY = (id: string) => [...LE_INVENTORY_ITEM_KEY(id), 'mrp'] as const;
export const LE_SITE_ITEMS_KEY = (id: string) => [...LE_INVENTORY_ITEM_KEY(id), 'sites'] as const;
export const LE_VALUATION_DEFAULT_KEY = [...LE_INVENTORY_ITEMS_KEY, 'valuation-default'] as const;
