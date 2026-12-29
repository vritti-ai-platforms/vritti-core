import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { ImportChargeSelectSort, ImportChargeSelectSource } from '@/schemas/import-rules';

export type ImportChargeSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  ImportChargeSelectSource,
  NoAdditionalKeys,
  TClearable,
  ImportChargeSelectSort
> & { countryCode?: string; excludeId?: string };

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, ImportChargeSelectSource, ImportChargeSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'countryCode' },
};

// A picker over the import charges in the order each country works them out, those of one country when given
export function ImportChargeSelector<TKeys extends string = never, TClearable extends boolean = false>({
  countryCode,
  excludeId,
  fieldKeys,
  ...props
}: ImportChargeSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      NoSelectFields,
      SelectorKeys<TKeys, NoAdditionalKeys>,
      ImportChargeSelectSource,
      TClearable,
      ImportChargeSelectSort
    >
      label="Import Charge"
      placeholder="Select import charge"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/import-charges"
      params={{ ...(countryCode ? { countryCode } : {}), ...(excludeId ? { excludeId } : {}) }}
    />
  );
}
