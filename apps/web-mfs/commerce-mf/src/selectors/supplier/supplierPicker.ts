import type { SelectorProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import type { ReactElement } from 'react';
import type { SupplierDocumentPickerMode, SupplierPickerModeValues, SupplierSelectFields } from '@/schemas/suppliers';
import type { PricedSupplierKeys, PricedSupplierOption, SupplierOption } from './SupplierPriceOptionRow';
import type { PricedSupplierFilterInputs } from './supplierPickerHeader';

type SharedSupplierKeys = 'currencyCode,currencyCodes,purchasingBlocked,supplyingSite';

type PickerSelectProps<TKeys extends string, TClearable extends boolean> = DistributiveOmit<
  SelectorProps<SupplierSelectFields, never, never, TKeys, TClearable>,
  'fieldKeys' | 'header'
>;

export type SupplierPickerOption = SupplierOption<SharedSupplierKeys>;

export type PricedSupplierPickerOption = PricedSupplierOption<SharedSupplierKeys>;

export type SupplierPickerProps<TClearable extends boolean = false> = PickerSelectProps<
  SharedSupplierKeys,
  TClearable
> & {
  // The document the supplier is picked for
  mode: SupplierDocumentPickerMode;
  // The purchasing org the supplier is bought from in, with its terms there; nothing is listed until it is given
  purchasingOrganizationId: string | undefined;
};

// The picker of the documents every workspace enters
export type SupplierPicker = <TClearable extends boolean = false>(
  props: SupplierPickerProps<TClearable>,
) => ReactElement;

export type SourcingSupplierPickerProps<TClearable extends boolean = false> =
  | (PickerSelectProps<SharedSupplierKeys, TClearable> & {
      mode: typeof SupplierPickerModeValues.QUOTATION_REQUEST;
      purchaseId: string;
    })
  | (PickerSelectProps<PricedSupplierKeys<SharedSupplierKeys>, TClearable> &
      PricedSupplierFilterInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        siteId: string;
        purchasingOrganizationId?: string;
        pricedItemId: string;
        pricedUomId?: string;
        pricedUomSymbol?: string;
        pricedQuantity?: number;
        pricedOnDate?: string;
        neededBy?: string;
      });

// The picker of the workspace that sources a purchase: who to ask for a quotation and who to allocate an item to
export type SourcingSupplierPicker = <TClearable extends boolean = false>(
  props: SourcingSupplierPickerProps<TClearable>,
) => ReactElement;
