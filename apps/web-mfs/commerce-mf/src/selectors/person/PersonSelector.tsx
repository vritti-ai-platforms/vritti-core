import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { PersonSelectSource } from '@/schemas/people';

export type PersonSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  PersonSelectSource,
  TKeys,
  NoAdditionalKeys,
  TClearable
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, PersonSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A person picker with async search
export function PersonSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: PersonSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, PersonSelectSource, TClearable>
      label="Person"
      placeholder="Search people by name"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/people"
    />
  );
}
