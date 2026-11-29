import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { UserSelectSort, UserSelectSource } from '@/schemas/users';

export type UserSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  UserSelectSource,
  NoAdditionalKeys,
  TClearable,
  UserSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, UserSelectSource, UserSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'fullName', descriptionKey: 'email' },
};

// A user picker, each described by their email
export function UserSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: UserSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, UserSelectSource, TClearable, UserSelectSort>
      label="User"
      placeholder="Select user"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="users/select"
    />
  );
}
