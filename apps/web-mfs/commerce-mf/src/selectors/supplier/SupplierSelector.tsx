import { Select, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import { SupplierPickerModeValues, type SupplierSelectFields } from '@/schemas/suppliers';
import {
  PRICED_SUPPLIER_ADDITIONAL_KEYS,
  type PricedSupplierKeys,
  type PricedSupplierOption,
  pricedSupplierParams,
  type SupplierOption,
  SupplierPriceOptionRow,
} from './SupplierPriceOptionRow';

const ADDITIONAL_KEYS = 'currencyCode,currencyCodes,paymentTermName,purchasingBlocked' as const;

const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const;

// A legal entity supplier picker's option: the supplier's currencies and payment term
export type LeSupplierOption = SupplierOption<typeof ADDITIONAL_KEYS>;

// A priced legal entity supplier picker's option: the plain fields, whether it supplies the item, its price and sold units
export type PricedLeSupplierOption = PricedSupplierOption<typeof ADDITIONAL_KEYS>;

// What every mode lists the suppliers by
type LeSupplierPickerProps<TKeys extends string> = DistributiveOmit<
  SelectProps<SupplierSelectFields, TKeys>,
  'optionsEndpoint' | 'fieldKeys' | 'options' | 'params'
> & {
  // Lists only active suppliers
  activeOnly?: boolean;
  // Marks the suppliers already asked to quote on this purchase
  forPurchaseId?: string;
  // Lists only the suppliers enrolled at this site, and prices them there in priced mode
  siteId?: string;
};

// The params every mode sends
function leParams({
  activeOnly,
  forPurchaseId,
  siteId,
}: {
  activeOnly: boolean;
  forPurchaseId?: string;
  siteId?: string;
}) {
  return {
    ...(activeOnly ? { activeOnly: true } : {}),
    ...(forPurchaseId ? { forPurchaseId } : {}),
    ...(siteId ? { enrolledAtSiteId: siteId } : {}),
  };
}

// Plain mode lists the suppliers; priced mode lists them for an item at a site, each with what it charges today for the
// item in the picker's unit there
export type SupplierSelectorProps =
  | (LeSupplierPickerProps<typeof ADDITIONAL_KEYS> & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (LeSupplierPickerProps<PricedSupplierKeys<typeof ADDITIONAL_KEYS>> & {
      mode: typeof SupplierPickerModeValues.PRICED;
      siteId: string;
      pricedItemId: string;
      pricedUomId?: string;
      pricedUomSymbol?: string;
    });

const FIELD_KEYS = { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'currencyCode' } as const;

// Currencies, then the payment term in force, then whether it supplies the picker's item at the site, then a purchasing
// block
function describeSupplier(value: string, option: LeSupplierOption, supplies = false): string {
  const { currencyCodes, paymentTermName, purchasingBlocked } = option.additionals;
  return [
    currencyCodes.join(', ') || value,
    paymentTermName,
    supplies ? 'Supplies this item' : '',
    purchasingBlocked ? 'Purchasing blocked' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function describePricedSupplier(value: string, option: PricedLeSupplierOption): string {
  return describeSupplier(value, option, option.additionals.suppliesItem);
}

// Pre-configured Select for supplier selection with async search; form pickers offer only active suppliers. In priced
// mode each option shows what the supplier charges for the item in the picker's unit at the site
export const SupplierSelector = forwardRef<HTMLButtonElement, SupplierSelectorProps>((props, ref) => {
  if (props.mode === SupplierPickerModeValues.PRICED) {
    const {
      mode,
      activeOnly = true,
      forPurchaseId,
      siteId,
      pricedItemId,
      pricedUomId,
      pricedUomSymbol,
      ...rest
    } = props;
    return (
      <Select<SupplierSelectFields, typeof PRICED_KEYS>
        ref={ref}
        label="Supplier"
        placeholder="Select supplier"
        searchable
        optionsEndpoint="commerce-api/select-api/suppliers"
        transformDescription={describePricedSupplier}
        {...(pricedUomSymbol
          ? {
              renderOption: (row) => (
                <SupplierPriceOptionRow
                  {...row}
                  description={describePricedSupplier(row.option.description ?? '', row.option)}
                  uomSymbol={pricedUomSymbol}
                />
              ),
            }
          : {})}
        {...rest}
        params={{
          ...leParams({ activeOnly, forPurchaseId, siteId }),
          ...pricedSupplierParams(pricedItemId, pricedUomId),
        }}
        fieldKeys={{ ...FIELD_KEYS, additionalKeys: PRICED_KEYS }}
      />
    );
  }
  const { mode, activeOnly = true, forPurchaseId, siteId, ...rest } = props;
  return (
    <Select<SupplierSelectFields, typeof ADDITIONAL_KEYS>
      ref={ref}
      label="Supplier"
      placeholder="Select supplier"
      searchable
      optionsEndpoint="commerce-api/select-api/suppliers"
      transformDescription={describeSupplier}
      {...rest}
      params={leParams({ activeOnly, forPurchaseId, siteId })}
      fieldKeys={{ ...FIELD_KEYS, additionalKeys: ADDITIONAL_KEYS }}
    />
  );
});
SupplierSelector.displayName = 'SupplierSelector';
