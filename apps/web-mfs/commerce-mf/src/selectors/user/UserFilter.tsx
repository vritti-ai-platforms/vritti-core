import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { UserSelectSource } from '@/schemas/users';

export type UserFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  UserSelectSource,
  TKeys
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, UserSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'fullName', descriptionKey: 'email' },
};

// A filter by user, the location manager by default
export function UserFilter<TKeys extends string = never>({ fieldKeys, ...props }: UserFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, UserSelectSource>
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
