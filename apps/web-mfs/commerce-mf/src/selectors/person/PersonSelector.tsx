import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import { PersonPickerModeValues, type PersonSelectSort, type PersonSelectSource } from '@/schemas/people';

export type PersonSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  PersonSelectSource,
  NoAdditionalKeys,
  TClearable,
  PersonSelectSort
> &
  (
    | { mode?: typeof PersonPickerModeValues.PLAIN | typeof PersonPickerModeValues.NOT_SUPPLIER; companyId?: never }
    | {
        mode: typeof PersonPickerModeValues.CONTACT_OF | typeof PersonPickerModeValues.NOT_CONTACT_OF;
        companyId: string | undefined;
      }
  );

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PersonSelectSource, PersonSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A person picker with async search; notSupplier offers only those not yet a supplier, contactOf a company's active
// contacts and notContactOf the people not yet linked to it — those two stay inert until the company is known
export function PersonSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  mode = PersonPickerModeValues.PLAIN,
  companyId,
  ...props
}: PersonSelectorProps<TKeys, TClearable>) {
  const needsCompany = mode === PersonPickerModeValues.CONTACT_OF || mode === PersonPickerModeValues.NOT_CONTACT_OF;
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PersonSelectSource, TClearable, PersonSelectSort>
      label="Person"
      placeholder="Search people by name"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint={needsCompany && !companyId ? undefined : 'commerce-api/select-api/people'}
      params={{ mode, ...(needsCompany && companyId ? { companyId } : {}) }}
    />
  );
}
