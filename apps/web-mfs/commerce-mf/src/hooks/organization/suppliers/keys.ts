export const ORG_SUPPLIERS_KEY = ['commerce', 'org', 'suppliers'] as const;
export const ORG_SUPPLIERS_TABLE_KEY = [...ORG_SUPPLIERS_KEY, 'table'] as const;
export const ORG_SUPPLIER_SETTINGS_KEY = [...ORG_SUPPLIERS_KEY, 'settings'] as const;
export const ORG_SUPPLIER_KEY = (supplierId: string) => [...ORG_SUPPLIERS_KEY, supplierId] as const;
export const ORG_SUPPLIER_COUNTS_KEY = (supplierId: string) => [...ORG_SUPPLIER_KEY(supplierId), 'counts'] as const;
export const ORG_SUPPLIER_ORDER_CONTACTS_KEY = (supplierId: string) =>
  [...ORG_SUPPLIER_KEY(supplierId), 'order-contacts'] as const;
export const ORG_SUPPLIER_ITEMS_TABLE_KEY = (supplierId: string) =>
  [...ORG_SUPPLIER_KEY(supplierId), 'items', 'table'] as const;
export const ORG_SUPPLIER_LE_ENROLLMENTS_TABLE_KEY = (supplierId: string) =>
  [...ORG_SUPPLIER_KEY(supplierId), 'le-enrollments', 'table'] as const;
export const ORG_SUPPLIER_PO_ENROLLMENTS_TABLE_KEY = (supplierId: string) =>
  [...ORG_SUPPLIER_KEY(supplierId), 'po-enrollments', 'table'] as const;
export const ORG_SUPPLIER_ITEM_KEY = (supplierId: string, itemId: string) =>
  [...ORG_SUPPLIER_KEY(supplierId), 'items', itemId] as const;
