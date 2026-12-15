import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import { SitePickerModeValues, type SiteSelectSort, type SiteSelectSource } from '@/schemas/sites';

type BaseProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  NoSelectFields,
  TKeys,
  SiteSelectSource,
  NoAdditionalKeys,
  TClearable,
  SiteSelectSort
>;

export type SiteSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (BaseProps<TKeys, TClearable> & {
      mode?: typeof SitePickerModeValues.WORKSPACE;
      notCarryingItemId?: string;
    })
  | (BaseProps<TKeys, TClearable> & {
      mode: typeof SitePickerModeValues.ORGANIZATION;
      notInternalSupplier?: boolean;
    });

export type SitePickerOption = SelectedOption<NoSelectFields, NoAdditionalKeys>;

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, SiteSelectSource, SiteSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A picker over the workspace's active sites, where `notCarryingItemId` keeps the sites an item can still be added to;
// organization mode lists every site of the organization, and `notInternalSupplier` only those not yet a supplier
export function SiteSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SiteSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === SitePickerModeValues.ORGANIZATION) {
    const { mode, notInternalSupplier, fieldKeys, ...rest } = props;
    return (
      <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource, TClearable, SiteSelectSort>
        label="Site"
        placeholder="Select site"
        searchable
        {...selectorProps(DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="select-api/sites"
        params={{ mode, ...(notInternalSupplier ? { notInternalSupplier: true } : {}) }}
      />
    );
  }
  const { mode, notCarryingItemId, fieldKeys, ...rest } = props;
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource, TClearable, SiteSelectSort>
      label="Site"
      placeholder="Select site"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="select-api/sites"
      params={{
        mode: SitePickerModeValues.WORKSPACE,
        ...(notCarryingItemId ? { notCarrying: notCarryingItemId } : {}),
      }}
    />
  );
}
