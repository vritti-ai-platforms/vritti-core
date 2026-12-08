import type {
  SupplierItemPricesPermissions,
  SupplierSiteItemPagePermissions,
  UseAddPrice,
  UseDeletePrice,
  UsePriceHistoryQuery,
  UsePricesTable,
  UseSiteItem,
  UseSiteItemCounts,
  UseUpdatePrice,
  UseUpdateSiteItem,
} from './types';

// A supplier item's prices table and price history: in a purchasing organization its own prices and its sites'
// overrides, in a site workspace the prices in force at the session site (read-only)
export interface SupplierItemPricesBinding {
  permissions: SupplierItemPricesPermissions;
  tableKey: (supplierId: string, itemId: string) => readonly unknown[];
  tableSlug: (supplierId: string, itemId: string) => string;
  usePricesTable: UsePricesTable;
  usePriceHistoryQuery: UsePriceHistoryQuery;
  priceHistoryKey: (supplierId: string, itemId: string) => readonly unknown[];
  priceHistorySlug: (supplierId: string, itemId: string) => string;
  // Absent where the workspace only reads prices
  useAddPrice?: UseAddPrice;
  useUpdatePrice?: UseUpdatePrice;
  useDeletePrice?: UseDeletePrice;
  // Rows carry a site (a purchasing organization's prices span its sites)
  spansSites?: boolean;
}

// A site workspace's supplier site item page: the site's terms for the item and the prices in force there
export interface SupplierSiteItemPageBinding {
  permissions: SupplierSiteItemPagePermissions;
  useItemId: () => string;
  useSiteItem: UseSiteItem;
  // How many rows each list tab of the site item page holds
  useSiteItemCounts: UseSiteItemCounts;
  useUpdateSiteItem: UseUpdateSiteItem;
  prices: SupplierItemPricesBinding;
}
