import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PurchasingGroupSelectSort, PurchasingGroupSelectSource } from '@/schemas/purchasing-groups';

export type PurchasingGroupSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PurchasingGroupSelectSource,
  NoAdditionalKeys,
  TClearable,
  PurchasingGroupSelectSort
> & {
  includeInactive?: boolean;
};

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PurchasingGroupSelectSource,
  PurchasingGroupSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A purchasing group picker, each described by its code; only active groups unless `includeInactive`
export function PurchasingGroupSelector<TKeys extends string = never, TClearable extends boolean = false>({
  includeInactive,
  fieldKeys,
  ...props
}: PurchasingGroupSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PurchasingGroupSelectSource,
      TClearable,
      PurchasingGroupSelectSort
    >
      label="Purchasing Group"
      placeholder="Select purchasing group"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchasing-groups"
      params={includeInactive ? { includeInactive: true } : {}}
    />
  );
}
