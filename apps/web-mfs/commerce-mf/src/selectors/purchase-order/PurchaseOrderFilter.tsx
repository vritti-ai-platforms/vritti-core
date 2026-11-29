import {
  type NoAdditionalKeys,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { PurchaseOrderSelectFields, PurchaseOrderSelectSource } from '@/schemas/purchase-orders';

export type PurchaseOrderFilterProps<TKeys extends string = never> = SelectorFilterProps<
  PurchaseOrderSelectFields,
  PurchaseOrderSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<PurchaseOrderSelectFields, PurchaseOrderSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'poNumber' },
};

// A filter by purchase order with async search
export function PurchaseOrderFilter<TKeys extends string = never>({
  fieldKeys,
  ...props
}: PurchaseOrderFilterProps<TKeys>) {
  return (
    <SelectFilter<PurchaseOrderSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PurchaseOrderSelectSource>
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
