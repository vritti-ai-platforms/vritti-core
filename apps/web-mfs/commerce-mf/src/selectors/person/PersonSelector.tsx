import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PersonSelectSort, PersonSelectSource } from '@/schemas/people';

export type PersonSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  PersonSelectSource,
  NoAdditionalKeys,
  TClearable,
  PersonSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, PersonSelectSource, PersonSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A person picker with async search
export function PersonSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PersonSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PersonSelectSource, TClearable, PersonSelectSort>
      label="Person"
      placeholder="Search people by name"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/people"
    />
  );
}
