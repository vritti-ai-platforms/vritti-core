import type { CurrencyCode } from '@vritti/quantum-ui/currency';
export const CATALOGS_KEY = ['commerce', 'site', 'catalogs'] as const;
export const CATALOGS_TABLE_KEY = [...CATALOGS_KEY, 'table'] as const;
export const CATALOG_KEY = (id: string) => [...CATALOGS_KEY, id] as const;
export const CATALOG_COUNTS_KEY = (id: string) => [...CATALOG_KEY(id), 'counts'] as const;
export const CATALOG_LISTINGS_TABLE_KEY = (catalogId: string) =>
  [...CATALOGS_KEY, catalogId, 'listings', 'table'] as const;
export const CATALOG_CURRENCIES_KEY = (catalogId: string) => [...CATALOGS_KEY, catalogId, 'currencies'] as const;
export const CATALOG_CURRENCY_LISTINGS_TABLE_KEY = (catalogId: string, currencyCode: CurrencyCode) =>
  [...CATALOG_CURRENCIES_KEY(catalogId), currencyCode, 'listings', 'table'] as const;
