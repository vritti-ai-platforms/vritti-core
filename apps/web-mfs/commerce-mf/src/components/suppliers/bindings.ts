import type {
  SupplierItemPricesPermissions,
  UseAddPrice,
  UseDeletePrice,
  UsePriceHistoryQuery,
  UseUpdatePrice,
} from './types';

// A supplier item's price history and price writes: in a purchasing organization its own prices and its sites'
// overrides
export interface SupplierItemPricesBinding {
  permissions: SupplierItemPricesPermissions;
  usePriceHistoryQuery: UsePriceHistoryQuery;
  priceHistoryKey: (supplierId: string, itemId: string | undefined) => readonly unknown[];
  priceHistorySlug: (supplierId: string) => string;
  // Absent where the workspace only reads prices
  useAddPrice?: UseAddPrice;
  useUpdatePrice?: UseUpdatePrice;
  useDeletePrice?: UseDeletePrice;
}
