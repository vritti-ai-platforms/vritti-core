import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { UserSelectSort, UserSelectSource } from '@/schemas/users';

export type UserFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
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

// A filter by user, the location manager by default
export function UserFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: UserFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, UserSelectSource, TClearable, UserSelectSort>
      name="managerId"
      label="Manager"
      placeholder="Select user"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="users/select"
    />
  );
}
UserFilter.displayName = 'UserFilter';
UserFilter.defaultLabel = 'Manager';
UserFilter.defaultName = 'managerId';
