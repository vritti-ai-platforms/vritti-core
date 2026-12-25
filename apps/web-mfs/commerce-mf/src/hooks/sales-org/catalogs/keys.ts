export const SO_CATALOGS_KEY = ['commerce', 'so', 'catalogs'] as const;
export const SO_CATALOGS_TABLE_KEY = [...SO_CATALOGS_KEY, 'table'] as const;
export const SO_CATALOG_KEY = (id: string) => [...SO_CATALOGS_KEY, id] as const;
export const SO_CATALOG_LISTINGS_TABLE_KEY = (id: string) => [...SO_CATALOG_KEY(id), 'listings', 'table'] as const;
export const SO_CATALOG_PRICE_RECORDS_TABLE_KEY = (id: string) =>
  [...SO_CATALOG_KEY(id), 'price-records', 'table'] as const;
export const SO_CATALOG_PRICE_LIST_MEMBERS_TABLE_KEY = (id: string) =>
  [...SO_CATALOG_KEY(id), 'price-list-members', 'table'] as const;
