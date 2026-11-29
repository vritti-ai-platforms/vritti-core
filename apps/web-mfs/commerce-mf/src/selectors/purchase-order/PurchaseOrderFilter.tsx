import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type {
  PurchaseOrderSelectFields,
  PurchaseOrderSelectSort,
  PurchaseOrderSelectSource,
} from '@/schemas/purchase-orders';

export type PurchaseOrderFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  PurchaseOrderSelectFields,
  TKeys,
  PurchaseOrderSelectSource,
  NoAdditionalKeys,
  TClearable,
  PurchaseOrderSelectSort
>;

const DEFAULTS: SelectorDefaults<
  PurchaseOrderSelectFields,
  NoAdditionalKeys,
  PurchaseOrderSelectSource,
  PurchaseOrderSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'poNumber' },
};

// A filter by purchase order with async search
export function PurchaseOrderFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PurchaseOrderFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      PurchaseOrderSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PurchaseOrderSelectSource,
      TClearable,
      PurchaseOrderSelectSort
    >
      name="purchaseOrderId"
      label="Purchase Order"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchase-orders"
    />
  );
}
PurchaseOrderFilter.displayName = 'PurchaseOrderFilter';
PurchaseOrderFilter.defaultLabel = 'Purchase Order';
PurchaseOrderFilter.defaultName = 'purchaseOrderId';
