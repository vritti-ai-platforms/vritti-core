import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import {
  type SiteSupplierSelectFields,
  type SiteSupplierSelectSource,
  SupplierPickerModeValues,
} from '@/schemas/suppliers';

export type SiteSupplierFilterProps<TKeys extends string = never> = SelectorFilterProps<
  SiteSupplierSelectFields,
  SiteSupplierSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<SiteSupplierSelectFields, SiteSupplierSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A filter by the legal entity's suppliers as the session site sees them
export function SiteSupplierFilter<TKeys extends string = never>({
  fieldKeys,
  ...props
}: SiteSupplierFilterProps<TKeys>) {
  return (
    <SelectFilter<SiteSupplierSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSupplierSelectSource>
      name="supplierId"
      label="Supplier"
      placeholder="Select supplier"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/site-suppliers"
      params={{ mode: SupplierPickerModeValues.PLAIN }}
    />
  );
}
SiteSupplierFilter.displayName = 'SiteSupplierFilter';
SiteSupplierFilter.defaultLabel = 'Supplier';
SiteSupplierFilter.defaultName = 'supplierId';
