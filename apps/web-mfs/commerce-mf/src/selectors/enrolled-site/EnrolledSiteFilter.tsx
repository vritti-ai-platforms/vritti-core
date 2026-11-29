import {
  type NoAdditionalKeys,
  type NoSelectFields,
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  type SelectorKeys,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import type { SiteSelectSource } from '@/schemas/sites';

type EnrollmentOwner =
  | { supplierId: string; inventoryItemId?: never }
  | { inventoryItemId: string; supplierId?: never };

export type EnrolledSiteFilterProps<TKeys extends string = never> = SelectorFilterProps<
  NoSelectFields,
  SiteSelectSource,
  TKeys
> &
  EnrollmentOwner;

const DEFAULTS: SelectorDefaults<NoSelectFields, SiteSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'code' },
};

// A filter over the sites a supplier, or any supplier of an item, is enrolled at — paused enrollments included
export function EnrolledSiteFilter<TKeys extends string = never>({
  supplierId,
  inventoryItemId,
  fieldKeys,
  ...props
}: EnrolledSiteFilterProps<TKeys>) {
  return (
    <SelectFilter<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SiteSelectSource>
      name="sites"
      label="Sites"
      placeholder={props.multiple ? 'Select sites' : 'Select site'}
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="select-api/sites"
      params={{
        ...(supplierId ? { supplierId } : {}),
        ...(inventoryItemId ? { inventoryItemId } : {}),
        isEnrolled: true,
      }}
    />
  );
}
EnrolledSiteFilter.displayName = 'EnrolledSiteFilter';
EnrolledSiteFilter.defaultLabel = 'Sites';
EnrolledSiteFilter.defaultName = 'sites';
