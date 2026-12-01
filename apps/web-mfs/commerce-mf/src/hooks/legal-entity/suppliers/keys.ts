export const SUPPLIERS_KEY = ['commerce', 'le', 'suppliers'] as const;
export const SUPPLIERS_TABLE_KEY = [...SUPPLIERS_KEY, 'table'] as const;
export const SUPPLIER_KEY = (supplierId: string) => [...SUPPLIERS_KEY, supplierId] as const;
export const SUPPLIER_PURCHASING_ORGS_KEY = (supplierId: string) =>
  [...SUPPLIER_KEY(supplierId), 'purchasing-orgs'] as const;
