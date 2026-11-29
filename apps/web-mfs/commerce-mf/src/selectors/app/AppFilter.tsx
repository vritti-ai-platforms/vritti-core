import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { AppSelectSort, AppSelectSource } from '@/schemas/apps';

export type AppFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  NoSelectFields,
  TKeys,
  AppSelectSource,
  NoAdditionalKeys,
  TClearable,
  AppSelectSort
>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, AppSelectSource, AppSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'clientId' },
};

// A filter by app with async search
export function AppFilter<TKeys extends string = never, TClearable extends boolean = true>({
  fieldKeys,
  ...props
}: AppFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, AppSelectSource, TClearable, AppSelectSort>
      name="appId"
      label="App"
      placeholder="Select app"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/apps"
    />
  );
}
AppFilter.displayName = 'AppFilter';
AppFilter.defaultLabel = 'App';
AppFilter.defaultName = 'appId';
