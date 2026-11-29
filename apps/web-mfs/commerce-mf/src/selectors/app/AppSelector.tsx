import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { AppSelectSort, AppSelectSource } from '@/schemas/apps';

export type AppSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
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

// An app picker with async search (single or multi-select)
export function AppSelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: AppSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, AppSelectSource, TClearable, AppSelectSort>
      label="App"
      placeholder="Select app"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/apps"
    />
  );
}
