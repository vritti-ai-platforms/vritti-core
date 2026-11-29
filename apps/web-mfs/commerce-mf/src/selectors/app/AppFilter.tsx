import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { AppSelectSource } from '@/schemas/apps';

export type AppFilterProps<TKeys extends string = never> = SelectorFilterProps<NoSelectFields, AppSelectSource, TKeys>;

const DEFAULTS: SelectorDefaults<NoSelectFields, AppSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'clientId' },
};

// A filter by app with async search
export function AppFilter<TKeys extends string = never>({ fieldKeys, ...props }: AppFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, AppSelectSource>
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
