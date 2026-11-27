import type { SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import type { ComponentType } from 'react';
import type { SupplierPickerModeValues, SupplierSelectFields } from '@/schemas/suppliers';
import type { PricedSupplierKeys, PricedSupplierOption, SupplierOption } from './SupplierPriceOptionRow';

// The keys every supplier picker asks for, at a site or at the legal entity
type SharedSupplierKeys = 'currencyCode,currencyCodes,purchasingBlocked';

type PickerSelectProps<TKeys extends string> = DistributiveOmit<
  SelectProps<SupplierSelectFields, TKeys>,
  'optionsEndpoint' | 'fieldKeys' | 'options' | 'params'
> & {
  activeOnly?: boolean;
  // Marks the suppliers already asked to quote on this purchase
  forPurchaseId?: string;
  // The site the suppliers are listed (and in priced mode priced) for: the legal entity's picker needs it, a site's
  // always lists them for the session site
  siteId?: string;
};

// What any supplier picker's option holds in plain mode: the supplier's currencies and its purchasing block
export type SupplierPickerOption = SupplierOption<SharedSupplierKeys>;

// What any supplier picker's option holds in priced mode: the plain fields, whether it supplies the item, its price
// and the units it sells the item in
export type PricedSupplierPickerOption = PricedSupplierOption<SharedSupplierKeys>;

// The props a shared component may pass whichever supplier picker its workspace binds, in either mode
export type SupplierPickerProps =
  | (PickerSelectProps<SharedSupplierKeys> & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (PickerSelectProps<PricedSupplierKeys<SharedSupplierKeys>> & {
      mode: typeof SupplierPickerModeValues.PRICED;
      siteId: string;
      pricedItemId: string;
      pricedUomId?: string;
      pricedUomSymbol?: string;
    });

// A workspace's supplier picker as a shared component receives it
export type SupplierPicker = ComponentType<SupplierPickerProps>;
