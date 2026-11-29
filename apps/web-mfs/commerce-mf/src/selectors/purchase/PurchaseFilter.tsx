import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { PurchaseSelectSort, PurchaseSelectSource } from '@/schemas/purchases';

export type PurchaseFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  PurchaseSelectSource,
  NoAdditionalKeys,
  TClearable,
  PurchaseSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PurchaseSelectSource, PurchaseSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'purchaseNumber', descriptionKey: 'stage' },
};

// A filter by purchase with async search
export function PurchaseFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PurchaseFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PurchaseSelectSource,
      TClearable,
      PurchaseSelectSort
    >
      name="purchaseId"
      label="Purchase"
      placeholder="Select purchase"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchases"
    />
  );
}
PurchaseFilter.displayName = 'PurchaseFilter';
PurchaseFilter.defaultLabel = 'Purchase';
PurchaseFilter.defaultName = 'purchaseId';
