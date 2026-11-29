import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { UserSelectSource } from '@/schemas/users';

export type UserSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  UserSelectSource,
  TKeys,
  NoAdditionalKeys,
  TClearable
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, UserSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'fullName', descriptionKey: 'email' },
};

// A user picker, each described by their email
export function UserSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: UserSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, UserSelectSource, TClearable>
      label="User"
      placeholder="Select user"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="users/select"
    />
  );
}
