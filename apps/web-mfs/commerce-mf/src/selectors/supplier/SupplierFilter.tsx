import type { NoAdditionalKeys, SelectorKeys } from '@vritti/quantum-ui/Select';
import {
  SelectFilter,
  type SelectorDefaults,
  type SelectorFilterProps,
  selectorFilterProps,
} from '@vritti/quantum-ui/Select';
import { type LeSupplierSelectFields, SupplierPickerModeValues, type SupplierSelectSource } from '@/schemas/suppliers';

export type SupplierFilterProps<TKeys extends string = never> = SelectorFilterProps<
  LeSupplierSelectFields,
  SupplierSelectSource,
  TKeys
> & {
  inventoryItemId?: string;
};

const DEFAULTS: SelectorDefaults<LeSupplierSelectFields, SupplierSelectSource, NoAdditionalKeys> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName' },
};

// A filter by supplier; `inventoryItemId` keeps the suppliers of one item
export function SupplierFilter<TKeys extends string = never>({
  inventoryItemId,
  fieldKeys,
  ...props
}: SupplierFilterProps<TKeys>) {
  return (
    <SelectFilter<LeSupplierSelectFields, SelectorKeys<TKeys, NoAdditionalKeys>, SupplierSelectSource>
      name="supplierId"
      label="Supplier"
      placeholder="Select supplier"
      {...selectorFilterProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/suppliers"
      params={{ mode: SupplierPickerModeValues.PLAIN, ...(inventoryItemId ? { inventoryItemId } : {}) }}
    />
  );
}
SupplierFilter.displayName = 'SupplierFilter';
SupplierFilter.defaultLabel = 'Supplier';
SupplierFilter.defaultName = 'supplierId';
