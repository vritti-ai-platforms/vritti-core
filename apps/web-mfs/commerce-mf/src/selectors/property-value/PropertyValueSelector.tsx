import {
  type NoAdditionalKeys,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  PropertyValueSelectFields,
  PropertyValueSelectSort,
  PropertyValueSelectSource,
} from '@/schemas/properties';

export type PropertyValueSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  PropertyValueSelectFields,
  TKeys,
  PropertyValueSelectSource,
  NoAdditionalKeys,
  TClearable,
  PropertyValueSelectSort
> & {
  propertyId: string | undefined;
};

const DEFAULTS: SelectorDefaults<
  PropertyValueSelectFields,
  NoAdditionalKeys,
  PropertyValueSelectSource,
  PropertyValueSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'value' },
};

// A picker of one property's values, in the property's own order; it lists nothing until the property is known
export function PropertyValueSelector<TKeys extends string = never, TClearable extends boolean = false>({
  propertyId,
  fieldKeys,
  ...props
}: PropertyValueSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PropertyValueSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PropertyValueSelectSource,
      TClearable,
      PropertyValueSelectSort
    >
      label="Value"
      placeholder="Select value"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint={propertyId ? 'commerce-api/select-api/property-values' : undefined}
      params={propertyId ? { propertyId } : {}}
    />
  );
}
