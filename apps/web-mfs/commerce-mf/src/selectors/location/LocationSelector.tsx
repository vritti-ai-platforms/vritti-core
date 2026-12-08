import {
  type NoAdditionalKeys,
  type NoSelectFields,
  Select,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type { LocationRole, LocationSelectSort, LocationSelectSource } from '@/schemas/locations';

type LocationInputs = {
  roles?: LocationRole[];
  inventoryItemId?: string;
  excludeUsedOnGoodsReceiptItemId?: string;
  goodsReceiptLotId?: string;
  siteId?: string;
  excludeIds?: string[];
};

export type LocationSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = SelectorProps<
  NoSelectFields,
  TKeys,
  LocationSelectSource,
  NoAdditionalKeys,
  TClearable,
  LocationSelectSort
> &
  LocationInputs;

// Renders the parent breadcrumb from an ltree path, dropping the leaf segment shown as the option label
export function formatLocationPath(path: string): string {
  return path
    .split('.')
    .slice(0, -1)
    .map((segment) => segment.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' › ');
}

// The query params for the inputs given — `siteId` keeps one of the legal entity's sites' locations
function locationParams({
  roles,
  inventoryItemId,
  excludeUsedOnGoodsReceiptItemId,
  goodsReceiptLotId,
  siteId,
  excludeIds,
}: LocationInputs) {
  return {
    ...(roles?.length ? { locationRoles: roles.join(',') } : {}),
    ...(inventoryItemId ? { inventoryItemId } : {}),
    ...(excludeUsedOnGoodsReceiptItemId ? { excludeUsedOnGoodsReceiptItemId } : {}),
    ...(goodsReceiptLotId ? { goodsReceiptLotId } : {}),
    ...(siteId ? { atSiteId: siteId } : {}),
    ...(excludeIds?.length ? { excludeIds: excludeIds.join(',') } : {}),
  };
}

const DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, LocationSelectSource, LocationSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'path', groupIdKey: 'locationRole' },
  rendering: { transformDescription: formatLocationPath },
};

// A location picker grouped by role and described by its parent path; `roles` narrows it, `excludeIds` leaves some out
export function LocationSelector<TKeys extends string = never, TClearable extends boolean = false>({
  roles,
  inventoryItemId,
  excludeUsedOnGoodsReceiptItemId,
  goodsReceiptLotId,
  siteId,
  excludeIds,
  fieldKeys,
  ...props
}: LocationSelectorProps<TKeys, TClearable>) {
  return (
    <Select<NoSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, LocationSelectSource, TClearable, LocationSelectSort>
      label="Location"
      placeholder="Select location"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/locations"
      params={locationParams({
        roles,
        inventoryItemId,
        excludeUsedOnGoodsReceiptItemId,
        goodsReceiptLotId,
        siteId,
        excludeIds,
      })}
    />
  );
}
