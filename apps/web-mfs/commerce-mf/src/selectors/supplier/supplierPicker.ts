import type { SelectorProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import type { ReactElement } from 'react';
import type { SupplierPickerModeValues, SupplierSelectFields } from '@/schemas/suppliers';
import type { PricedSupplierKeys, PricedSupplierOption, SupplierOption } from './SupplierPriceOptionRow';

type SharedSupplierKeys = 'currencyCode,currencyCodes,purchasingBlocked';

type PickerSelectProps<TKeys extends string, TClearable extends boolean> = DistributiveOmit<
  SelectorProps<SupplierSelectFields, never, never, TKeys, TClearable>,
  'fieldKeys'
> & {
  activeOnly?: boolean;
  forPurchaseId?: string;
  siteId?: string;
};

export type SupplierPickerOption = SupplierOption<SharedSupplierKeys>;

export type PricedSupplierPickerOption = PricedSupplierOption<SharedSupplierKeys>;

export type SupplierPickerProps<TClearable extends boolean = false> =
  | (PickerSelectProps<SharedSupplierKeys, TClearable> & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (PickerSelectProps<PricedSupplierKeys<SharedSupplierKeys>, TClearable> & {
      mode: typeof SupplierPickerModeValues.PRICED;
      siteId: string;
      pricedItemId: string;
      pricedUomId?: string;
      pricedUomSymbol?: string;
    });

export type SupplierPicker = <TClearable extends boolean = false>(
  props: SupplierPickerProps<TClearable>,
) => ReactElement;
