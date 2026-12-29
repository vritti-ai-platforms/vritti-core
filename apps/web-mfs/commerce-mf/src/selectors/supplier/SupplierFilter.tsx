import type { SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  SelectOptionRow,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import { InternalSupplierBadge } from '@/components/suppliers/InternalSupplierBadge';
import {
  type SupplierListSelectFields,
  type SupplierListSelectSource,
  SupplierPickerModeValues,
  type SupplierSelectSort,
} from '@/schemas/suppliers';

const ADDITIONAL_KEYS = 'supplyingSite' as const;

export type SupplierFilterProps<TKeys extends string = never, TClearable extends boolean = true> = SelectorFilterProps<
  SupplierListSelectFields,
  TKeys,
  SupplierListSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  SupplierSelectSort
> & {
  inventoryItemId?: string;
};

const DEFAULTS: SelectorDefaults<
  SupplierListSelectFields,
  typeof ADDITIONAL_KEYS,
  SupplierListSelectSource,
  SupplierSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'code', additionalKeys: ADDITIONAL_KEYS },
  rendering: {
    renderOption: (row) => {
      const { supplyingSite } = row.option.additionals;
      return (
        <SelectOptionRow {...row} endAdornment={supplyingSite && <InternalSupplierBadge site={supplyingSite} />} />
      );
    },
  },
};

// A filter by supplier, each with its code and, for a site of ours, the site; `inventoryItemId` keeps the suppliers of
// one item
export function SupplierFilter<TKeys extends string = never, TClearable extends boolean = true>({
  inventoryItemId,
  fieldKeys,
  ...props
}: SupplierFilterProps<TKeys, TClearable>) {
  return (
    <SelectFilter<
      SupplierListSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      SupplierListSelectSource,
      TClearable,
      SupplierSelectSort
    >
      name="supplierId"
      label="Supplier"
      placeholder="Select supplier"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/suppliers"
      params={
        inventoryItemId
          ? { mode: SupplierPickerModeValues.ITEM, inventoryItemId }
          : { mode: SupplierPickerModeValues.ALL }
      }
    />
  );
}
SupplierFilter.displayName = 'SupplierFilter';
SupplierFilter.defaultLabel = 'Supplier';
SupplierFilter.defaultName = 'supplierId';
