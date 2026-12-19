import { Badge } from '@vritti/quantum-ui/Badge';
import {
  SelectFilter,
  SelectOptionRow,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { SupplierItemSelectFields, SupplierItemSelectSort, SupplierItemSelectSource } from '@/schemas/suppliers';
import {
  describeTracking,
  labelPlainSupplierItem,
  type SupplierItemInputs,
  supplierItemParams,
} from './SupplierItemSelector';

const ADDITIONAL_KEYS = 'symbol' as const;

export type SupplierItemFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  SupplierItemSelectFields,
  TKeys,
  SupplierItemSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  SupplierItemSelectSort
> &
  SupplierItemInputs;

const DEFAULTS: SelectorDefaults<
  SupplierItemSelectFields,
  typeof ADDITIONAL_KEYS,
  SupplierItemSelectSource,
  SupplierItemSelectSort
> = {
  fieldKeys: {
    valueKey: 'id',
    labelKey: 'name',
    descriptionKey: 'tracking',
    groupIdKey: 'categoryId',
    additionalKeys: ADDITIONAL_KEYS,
  },
  rendering: {
    transformLabel: labelPlainSupplierItem,
    renderOption: (row) => (
      <SelectOptionRow
        {...row}
        description={row.option.description && describeTracking(row.option.description)}
        endAdornment={
          <Badge variant="outline" className="font-mono">
            {row.option.additionals.symbol}
          </Badge>
        }
      />
    ),
  },
};

// A filter by supplier item, taking SupplierItemSelector's inputs; an item sold in several units is one row per unit,
// each with its unit and tracking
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
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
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
