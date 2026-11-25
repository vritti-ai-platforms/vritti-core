import { Select, type SelectOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { SupplierPricing } from '@/schemas/suppliers';
import { supplierPricingProps } from './SupplierPriceOptionRow';

export type SupplierSelectorProps = DistributiveOmit<SelectProps, 'optionsEndpoint'> &
  SupplierPricing & {
    activeOnly?: boolean;
  };

const DEFAULT_FIELD_KEYS = {
  valueKey: 'id',
  labelKey: 'displayName',
  descriptionKey: 'currencyCode',
  additionalKeys: 'currencyCode,currencyCodes,paymentTermName,purchasingBlocked',
} as const;

// Currencies, then the payment term in force, then whether it supplies the picker's item at the site, then a purchasing
// block
function defaultTransformDescription(value: string, option: SelectOption): string {
  const additionals = option.additionals ?? {};
  const currencyCode = Array.isArray(additionals.currencyCodes)
    ? additionals.currencyCodes.join(', ')
    : typeof additionals.currencyCode === 'string'
      ? additionals.currencyCode.trim()
      : '';
  const paymentTerm = typeof additionals.paymentTermName === 'string' ? additionals.paymentTermName : '';
  const supplies = additionals.suppliesItem === true ? 'Supplies this item' : '';
  const blocked = additionals.purchasingBlocked === true ? 'Purchasing blocked' : '';
  const parts = [currencyCode || value, paymentTerm, supplies, blocked].filter(Boolean);
  return parts.join(' · ');
}

// Pre-configured Select for supplier selection with async search; form pickers offer only active suppliers, and with
// pricedItemId, pricedUomId and its symbol (and an enrolledAtSiteId param) each option shows what the supplier charges
// for that item in that unit at the site
export const SupplierSelector = forwardRef<HTMLButtonElement, SupplierSelectorProps>(
  ({ fieldKeys, activeOnly = true, pricedItemId, pricedUomId, pricedUomSymbol, params, ...props }, ref) => {
    const keys = { ...DEFAULT_FIELD_KEYS, ...fieldKeys };
    const pricing = supplierPricingProps(
      { pricedItemId, pricedUomId, pricedUomSymbol },
      { additionalKeys: keys.additionalKeys, describe: defaultTransformDescription },
    );
    return (
      <Select
        ref={ref}
        label="Supplier"
        placeholder="Select supplier"
        searchable
        optionsEndpoint="commerce-api/select-api/suppliers"
        transformDescription={defaultTransformDescription}
        {...(pricing.renderOption ? { renderOption: pricing.renderOption } : {})}
        {...props}
        params={{ ...params, ...(activeOnly ? { activeOnly: true } : {}), ...pricing.params }}
        fieldKeys={{ ...keys, additionalKeys: pricing.additionalKeys }}
      />
    );
  },
);
SupplierSelector.displayName = 'SupplierSelector';
