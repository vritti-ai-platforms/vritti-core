import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type {
  PurchasingOrganizationSelectSort,
  PurchasingOrganizationSelectSource,
} from '@/schemas/supplier-purchasing-orgs';

export type PurchasingOrganizationFilterProps<
  TKeys extends string = never,
  TClearable extends boolean = true,
> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  PurchasingOrganizationSelectSource,
  NoAdditionalKeys,
  TClearable,
  PurchasingOrganizationSelectSort
>;

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PurchasingOrganizationSelectSource,
  PurchasingOrganizationSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter by the purchasing organizations the workspace reads
export function PurchasingOrganizationFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: PurchasingOrganizationFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PurchasingOrganizationSelectSource,
      TClearable,
      PurchasingOrganizationSelectSort
    >
      name="purchasingOrganizationId"
      label="Purchasing Org"
      placeholder="Select purchasing org"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/purchasing-organizations"
    />
  );
}
PurchasingOrganizationFilter.displayName = 'PurchasingOrganizationFilter';
PurchasingOrganizationFilter.defaultLabel = 'Purchasing Org';
PurchasingOrganizationFilter.defaultName = 'purchasingOrganizationId';
