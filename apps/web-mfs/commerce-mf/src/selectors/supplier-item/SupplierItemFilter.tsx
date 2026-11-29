import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { SupplierItemSelectFields, SupplierItemSelectSort, SupplierItemSelectSource } from '@/schemas/suppliers';
import { type SupplierItemInputs, supplierItemParams } from './SupplierItemSelector';

export type SupplierItemFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  SupplierItemSelectFields,
  TKeys,
  SupplierItemSelectSource,
  NoAdditionalKeys,
  TClearable,
  SupplierItemSelectSort
> &
  SupplierItemInputs;

const DEFAULTS: SelectorDefaults<
  SupplierItemSelectFields,
  NoAdditionalKeys,
  SupplierItemSelectSource,
  SupplierItemSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', groupIdKey: 'categoryId' },
};

// A filter by supplier item, taking SupplierItemSelector's inputs
export function SupplierItemFilter<TKeys extends string = never, TClearable extends boolean = true>({
  supplierId,
  purchaseOrderId,
  excludeOnGoodsReceiptId,
  fieldKeys,
  ...props
}: SupplierItemFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      SupplierItemSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      SupplierItemSelectSource,
      TClearable,
      SupplierItemSelectSort
    >
      name="supplierItemId"
      label="Supplier Item"
      placeholder="Select supplier item"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/supplier-items"
      params={supplierItemParams({ supplierId, purchaseOrderId, excludeOnGoodsReceiptId })}
    />
  );
}
SupplierItemFilter.displayName = 'SupplierItemFilter';
SupplierItemFilter.defaultLabel = 'Supplier Item';
SupplierItemFilter.defaultName = 'supplierItemId';
