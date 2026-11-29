import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PurchaseSelectSort, PurchaseSelectSource } from '@/schemas/purchases';

export type PurchaseSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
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

// A purchase picker, each described by its stage
export function PurchaseSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PurchaseSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PurchaseSelectSource, TClearable, PurchaseSelectSort>
      label="Purchase"
      placeholder="Select purchase"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchases"
    />
  );
}
