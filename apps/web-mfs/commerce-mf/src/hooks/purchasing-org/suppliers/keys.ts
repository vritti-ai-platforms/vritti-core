export const PO_SUPPLIERS_KEY = ['commerce', 'po', 'suppliers'] as const;
export const PO_SUPPLIERS_TABLE_KEY = [...PO_SUPPLIERS_KEY, 'table'] as const;
export const PO_SUPPLIER_KEY = (supplierId: string) => [...PO_SUPPLIERS_KEY, supplierId] as const;
export const PO_SUPPLIER_COUNTS_KEY = (supplierId: string) => [...PO_SUPPLIER_KEY(supplierId), 'counts'] as const;
export const PO_SUPPLIER_QUOTATIONS_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'quotations', 'table'] as const;
export const PO_SUPPLIER_ITEM_KEY = (supplierId: string, itemId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'items', itemId] as const;
export const PO_SUPPLIER_PRICES_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'prices', 'table'] as const;
export const PO_SUPPLIER_SOURCING_RULES_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'sourcing-rules', 'table'] as const;
export const PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY = (supplierId: string, itemId: string | undefined) =>
  [...PO_SUPPLIER_KEY(supplierId), 'price-history', itemId ?? null] as const;
export const PO_SUPPLIER_ITEMS_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'items', 'table'] as const;
export const PO_SUPPLIER_DELIVERY_COSTS_TABLE_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'delivery-costs', 'table'] as const;
export const PO_SUPPLIER_SITE_PAYMENT_TERMS_KEY = (supplierId: string) =>
  [...PO_SUPPLIER_KEY(supplierId), 'site-payment-terms'] as const;
