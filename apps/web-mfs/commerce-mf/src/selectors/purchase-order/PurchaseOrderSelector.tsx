import {
  ClearableSelect,
  type ClearableSelectorProps,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PurchaseOrderSelectFields, PurchaseOrderSelectSource } from '@/schemas/purchase-orders';

const ADDITIONAL_KEYS = 'currencyCode,exchangeRate' as const;

export type PurchaseOrderOption = SelectedOption<PurchaseOrderSelectFields, typeof ADDITIONAL_KEYS>;

export type PurchaseOrderSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = ClearableSelectorProps<
  PurchaseOrderSelectFields,
  PurchaseOrderSelectSource,
  TKeys,
  typeof ADDITIONAL_KEYS,
  TClearable
>;

const DEFAULTS: SelectorDefaults<PurchaseOrderSelectFields, PurchaseOrderSelectSource, typeof ADDITIONAL_KEYS> = {
  fieldKeys: { valueKey: 'id', labelKey: 'poNumber', additionalKeys: ADDITIONAL_KEYS },
};

// A clearable purchase order picker whose options carry the order's currency and its rate to the legal entity's
export function PurchaseOrderSelector<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PurchaseOrderSelectorProps<TKeys, TClearable>) {
  return (
    <ClearableSelect<
      PurchaseOrderSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      PurchaseOrderSelectSource,
      TClearable
    >
      label="Purchase Order"
      placeholder="Select purchase order"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchase-orders"
    />
  );
}
