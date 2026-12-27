import { useContextState } from '@vritti/quantum-ui/ContextBar';
import {
  Select,
  type SelectedOption,
  SelectFilter,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import {
  SITE_TYPE_OPTIONS,
  SitePickerModeValues,
  type SiteSelectFields,
  type SiteSelectSort,
  type SiteSelectSource,
} from '@/schemas/sites';
import { SiteOptionRow } from './SiteOptionRow';

const ADDITIONAL_KEYS = 'type' as const;

type BaseProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  SiteSelectFields,
  TKeys,
  SiteSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  SiteSelectSort
>;

export type SiteSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (BaseProps<TKeys, TClearable> & {
      mode?: typeof SitePickerModeValues.WORKSPACE;
      notCarryingItemId?: string;
      ofOtherCompanyThanSiteId?: string;
    })
  | (BaseProps<TKeys, TClearable> & {
      mode: typeof SitePickerModeValues.ORGANIZATION;
      notInternalSupplier?: boolean;
      legalEntityId?: string;
    });

export type SitePickerOption = SelectedOption<SiteSelectFields, typeof ADDITIONAL_KEYS>;

const DEFAULTS: SelectorDefaults<SiteSelectFields, typeof ADDITIONAL_KEYS, SiteSelectSource, SiteSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  rendering: { renderOption: (row) => <SiteOptionRow {...row} /> },
};

// A picker over the workspace's active sites, each with its code and type, where `notCarryingItemId` keeps the sites an item can still be added to
// and `ofOtherCompanyThanSiteId` those of another company than that site's;
// organization mode lists every site of the organization, narrowed in the picker by site type, `legalEntityId` to one
// legal entity's, and `notInternalSupplier` to those not yet a supplier
export function SiteSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SiteSelectorProps<TKeys, TClearable>,
) {
  const typeFilter = useContextState({});
  if (props.mode === SitePickerModeValues.ORGANIZATION) {
    const { mode, notInternalSupplier, legalEntityId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SiteSelectFields,
        SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
        SiteSelectSource,
        TClearable,
        SiteSelectSort
      >
        label="Site"
        placeholder="Select site"
        searchable
        header={
          <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
            <SelectFilter
              name="types"
              label="Type"
              placeholder="All"
              multiple
              mode="context"
              options={SITE_TYPE_OPTIONS}
            />
          </div>
        }
        context={typeFilter}
        {...selectorProps(DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="select-api/sites"
        params={{
          mode,
          ...(notInternalSupplier ? { notInternalSupplier: true } : {}),
          ...(legalEntityId ? { legalEntityId } : {}),
        }}
      />
    );
  }
  const { mode, notCarryingItemId, ofOtherCompanyThanSiteId, fieldKeys, ...rest } = props;
  return (
    <Select<SiteSelectFields, SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>, SiteSelectSource, TClearable, SiteSelectSort>
      label="Site"
      placeholder="Select site"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="select-api/sites"
      params={{
        mode: SitePickerModeValues.WORKSPACE,
        ...(notCarryingItemId ? { notCarrying: notCarryingItemId } : {}),
        ...(ofOtherCompanyThanSiteId ? { ofOtherCompanyThan: ofOtherCompanyThanSiteId } : {}),
      }}
    />
  );
}
