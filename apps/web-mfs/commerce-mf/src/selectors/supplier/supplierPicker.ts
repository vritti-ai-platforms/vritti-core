import type { SelectorProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import type { ReactElement } from 'react';
import type { SupplierPickerModeValues, SupplierSelectFields } from '@/schemas/suppliers';
import type { PricedSupplierKeys, PricedSupplierOption, SupplierOption } from './SupplierPriceOptionRow';
import type { PricedSupplierFilterInputs } from './supplierPickerHeader';

type SharedSupplierKeys = 'currencyCode,currencyCodes,purchasingBlocked,supplyingSite';

type PickerSelectProps<TKeys extends string, TClearable extends boolean> = DistributiveOmit<
  SelectorProps<SupplierSelectFields, never, never, TKeys, TClearable>,
  'fieldKeys' | 'header'
> & {
  activeOnly?: boolean;
  forPurchaseId?: string;
  siteId?: string;
  // The purchasing org the supplier is bought from in: a site's pickers list only its suppliers, with their terms there
  purchasingOrganizationId?: string;
};

export type SupplierPickerOption = SupplierOption<SharedSupplierKeys>;

export type PricedSupplierPickerOption = PricedSupplierOption<SharedSupplierKeys>;

export type SupplierPickerProps<TClearable extends boolean = false> =
  | (PickerSelectProps<SharedSupplierKeys, TClearable> & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (PickerSelectProps<PricedSupplierKeys<SharedSupplierKeys>, TClearable> &
      PricedSupplierFilterInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        siteId: string;
        pricedItemId: string;
        pricedUomId?: string;
        pricedUomSymbol?: string;
        pricedQuantity?: number;
        pricedOnDate?: string;
      });

export type SupplierPicker = <TClearable extends boolean = false>(
  props: SupplierPickerProps<TClearable>,
) => ReactElement;
