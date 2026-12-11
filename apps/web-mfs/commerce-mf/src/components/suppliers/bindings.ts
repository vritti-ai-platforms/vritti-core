import type {
  SupplierItemPricesPermissions,
  UseAddPrice,
  UseDeletePrice,
  UsePriceHistoryQuery,
  UsePricesTable,
  UseUpdatePrice,
} from './types';

// A supplier item's prices table and price history: in a purchasing organization its own prices and its sites'
// overrides, in a site workspace the prices in force at the session site (read-only)
export interface SupplierItemPricesBinding {
  permissions: SupplierItemPricesPermissions;
  tableKey: (supplierId: string) => readonly unknown[];
  tableSlug: (supplierId: string) => string;
  usePricesTable: UsePricesTable;
  usePriceHistoryQuery: UsePriceHistoryQuery;
  priceHistoryKey: (supplierId: string, itemId: string | undefined) => readonly unknown[];
  priceHistorySlug: (supplierId: string) => string;
  // Absent where the workspace only reads prices
  useAddPrice?: UseAddPrice;
  useUpdatePrice?: UseUpdatePrice;
  useDeletePrice?: UseDeletePrice;
  // Rows carry a site (a purchasing organization's prices span its sites)
  spansSites?: boolean;
}
