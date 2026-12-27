// Where a supplier picker's price for an item comes from: the supplier's own price in force for it; with none, what the
// site last ordered it at; or — for one of our sites — the catalog its company sells to our other sites from
export const SupplierPickerPriceSourceValues = {
  SUPPLIER_ITEM: 'SUPPLIER_ITEM',
  LAST_ORDER: 'LAST_ORDER',
  CATALOG: 'CATALOG',
} as const;
export type SupplierPickerPriceSource =
  (typeof SupplierPickerPriceSourceValues)[keyof typeof SupplierPickerPriceSourceValues];
