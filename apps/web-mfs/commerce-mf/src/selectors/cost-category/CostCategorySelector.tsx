import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { CostCategorySelectSort, CostCategorySelectSource } from '@/schemas/cost-categories';

export type CostCategorySelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  CostCategorySelectSource,
  NoAdditionalKeys,
  TClearable,
  CostCategorySelectSort
> & {
  chargeOnly?: boolean;
};

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, CostCategorySelectSource, CostCategorySelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'kind' },
};

// A picker over the organization's cost categories by kind; `chargeOnly` leaves out the item price one
export function CostCategorySelector<TKeys extends string = never, TClearable extends boolean = false>({
  chargeOnly,
  fieldKeys,
  ...props
}: CostCategorySelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      CostCategorySelectSource,
      TClearable,
      CostCategorySelectSort
    >
      label="Cost Category"
      placeholder="Select cost category"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/cost-categories"
      params={chargeOnly ? { chargeOnly: true } : {}}
    />
  );
}
