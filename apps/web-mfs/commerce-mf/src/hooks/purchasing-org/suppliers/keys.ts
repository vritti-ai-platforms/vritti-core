export const PO_SUPPLIERS_KEY = ['commerce', 'po', 'suppliers'] as const;
export const PO_SUPPLIERS_TABLE_KEY = [...PO_SUPPLIERS_KEY, 'table'] as const;
export const PO_SUPPLIER_KEY = (supplierId: string) => [...PO_SUPPLIERS_KEY, supplierId] as const;
export const PO_SUPPLIER_QUOTATIONS_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'quotations', 'table'] as const;
export const PO_SUPPLIER_ITEM_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'items', itemId] as const;
export const PO_SUPPLIER_ITEM_PRICES_TABLE_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_ITEM_KEY(supplierId, itemId), 'prices'] as const;
export const PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_ITEM_KEY(supplierId, itemId), 'price-history'] as const;
export const PO_SUPPLIER_ITEM_PURCHASING_DATA_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_ITEM_KEY(supplierId, itemId), 'purchasing-data'] as const;
export const PO_SUPPLIER_SITE_ITEMS_TABLE_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_ITEM_KEY(supplierId, itemId), 'site-items'] as const;
