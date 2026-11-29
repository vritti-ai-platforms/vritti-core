import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  PurchaseOrderSelectFields,
  PurchaseOrderSelectSort,
  PurchaseOrderSelectSource,
} from '@/schemas/purchase-orders';

const ADDITIONAL_KEYS = 'currencyCode,exchangeRate' as const;

export type PurchaseOrderOption = SelectedOption<PurchaseOrderSelectFields, typeof ADDITIONAL_KEYS>;

export type PurchaseOrderSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  PurchaseOrderSelectFields,
  TKeys,
  PurchaseOrderSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  PurchaseOrderSelectSort
>;

const DEFAULTS: SelectorDefaults<
  PurchaseOrderSelectFields,
  typeof ADDITIONAL_KEYS,
  PurchaseOrderSelectSource,
  PurchaseOrderSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'poNumber', additionalKeys: ADDITIONAL_KEYS },
};

// A purchase order picker whose options carry the order's currency and its rate to the legal entity's
export function PurchaseOrderSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PurchaseOrderSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PurchaseOrderSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      PurchaseOrderSelectSource,
      TClearable,
      PurchaseOrderSelectSort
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
