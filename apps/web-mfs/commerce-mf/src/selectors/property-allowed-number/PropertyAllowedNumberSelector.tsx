import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PropertyAllowedNumberSelectSort, PropertyAllowedNumberSelectSource } from '@/schemas/properties';

export type PropertyAllowedNumberSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  NoSelectFields,
  TKeys,
  PropertyAllowedNumberSelectSource,
  NoAdditionalKeys,
  TClearable,
  PropertyAllowedNumberSelectSort
> & {
  propertyId: string | undefined;
};

const DEFAULTS: SelectorDefaults<
  NoSelectFields,
  NoAdditionalKeys,
  PropertyAllowedNumberSelectSource,
  PropertyAllowedNumberSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'label' },
};

// A picker of the numbers one number property offers, smallest first; it lists nothing until the property is known
export function PropertyAllowedNumberSelector<TKeys extends string = never, TClearable extends boolean = false>({
  propertyId,
  fieldKeys,
  ...props
}: PropertyAllowedNumberSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      PropertyAllowedNumberSelectSource,
      TClearable,
      PropertyAllowedNumberSelectSort
    >
      label="Value"
      placeholder="Select value"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint={propertyId ? 'commerce-api/select-api/property-allowed-numbers' : undefined}
      params={propertyId ? { propertyId } : {}}
    />
  );
}
