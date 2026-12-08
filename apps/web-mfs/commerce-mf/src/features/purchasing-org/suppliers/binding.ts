import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import type { SupplierItemPricesBinding } from '@/components/suppliers/bindings';
import {
  PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY,
  PO_SUPPLIER_ITEM_PRICES_TABLE_KEY,
  useAddSupplierItemPrice,
  useDeleteSupplierItemPrice,
  useSupplierItemPriceHistoryQuery,
  useSupplierItemPricesTable,
  useUpdateSupplierItemPrice,
} from '@/hooks/purchasing-org/suppliers';

// The purchasing organization's prices for a supplier item, for every site or one site's own
export const pricesBinding: SupplierItemPricesBinding = {
  permissions: { ...PO_SUPPLIERS.prices, mrp: { view: PO_SUPPLIERS.prices.view, edit: PO_SUPPLIERS.prices.edit } },
  tableKey: PO_SUPPLIER_ITEM_PRICES_TABLE_KEY,
  tableSlug: (_supplierId, itemId) => `commerce-po-supplier-item-${itemId}-prices`,
  usePricesTable: useSupplierItemPricesTable,
  usePriceHistoryQuery: useSupplierItemPriceHistoryQuery,
  priceHistoryKey: PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY,
  priceHistorySlug: (_supplierId, itemId) => `commerce-po-supplier-item-${itemId}-price-history`,
  useAddPrice: useAddSupplierItemPrice,
  useUpdatePrice: useUpdateSupplierItemPrice,
  useDeletePrice: useDeleteSupplierItemPrice,
  spansSites: true,
};
