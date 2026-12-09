export const PO_SUPPLIERS_KEY = ['commerce', 'po', 'suppliers'] as const;
export const PO_SUPPLIERS_TABLE_KEY = [...PO_SUPPLIERS_KEY, 'table'] as const;
export const PO_SUPPLIER_KEY = (supplierId: string) => [...PO_SUPPLIERS_KEY, supplierId] as const;
export const PO_SUPPLIER_QUOTATIONS_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'quotations', 'table'] as const;
export const PO_SUPPLIER_ITEM_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'items', itemId] as const;
export const PO_SUPPLIER_PRICES_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'prices', 'table'] as const;
export const PO_SUPPLIER_SOURCE_LIST_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'source-list', 'table'] as const;
export const PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY = (supplierId: string, itemId: string | undefined) =>
  [...PO_SUPPLIER_KEY(supplierId), 'price-history', itemId ?? null] as const;
export const PO_SUPPLIER_ITEM_PURCHASING_DATA_KEY = (supplierId: string, itemId: string, siteId: string | null) =>
  [...PO_SUPPLIER_ITEM_KEY(supplierId, itemId), 'purchasing-data', siteId] as const;
