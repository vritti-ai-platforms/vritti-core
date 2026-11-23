export const ORG_INVENTORY_ITEMS_KEY = ['commerce', 'org', 'inventory-items'] as const;
export const ORG_INVENTORY_ITEMS_TABLE_KEY = ['commerce', 'org', 'inventory-items', 'table'] as const;
export const ORG_INVENTORY_ITEM_KEY = (inventoryItemId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId] as const;
export const ORG_INVENTORY_ITEM_COUNTS_KEY = (inventoryItemId: string) =>
  [...ORG_INVENTORY_ITEM_KEY(inventoryItemId), 'counts'] as const;
export const ORG_INVENTORY_ITEM_UOM_CONVERSIONS_KEY = (inventoryItemId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId, 'uom-conversions'] as const;
export const ORG_INVENTORY_ITEM_UNITS_KEY = (inventoryItemId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId, 'units'] as const;
export const ORG_INVENTORY_ITEM_SUPPLIER_UOMS_KEY = (inventoryItemId: string, supplierId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId, 'supplier-uoms', supplierId] as const;
export const ORG_INVENTORY_ITEM_MRP_KEY = (inventoryItemId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId, 'mrp'] as const;
export const ORG_INVENTORY_ITEM_SUPPLIERS_TABLE_KEY = (inventoryItemId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId, 'suppliers'] as const;
export const ORG_INVENTORY_ITEM_STORAGE_TYPES_KEY = (inventoryItemId: string) =>
  ['commerce', 'org', 'inventory-items', inventoryItemId, 'storage-types'] as const;
