import { Select, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { SupplierEnrollmentStatus } from '@/schemas/supplier-enrollments';
import { SupplierPickerModeValues, type SupplierSelectFields } from '@/schemas/suppliers';
import {
  PRICED_SUPPLIER_ADDITIONAL_KEYS,
  type PricedSupplierKeys,
  type PricedSupplierOption,
  pricedSupplierParams,
  type SupplierOption,
  SupplierPriceOptionRow,
} from '@/selectors/supplier/SupplierPriceOptionRow';

const ADDITIONAL_KEYS =
  'code,currencyCode,currencyCodes,defaultPaymentTermId,paymentTermId,enrollmentStatus,isActive,purchasingBlocked' as const;

const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const;

// A site supplier picker's option: the supplier's currencies, payment term and enrollment at the site
export type SiteSupplierOption = SupplierOption<typeof ADDITIONAL_KEYS>;

// A priced site supplier picker's option: the plain fields, whether it supplies the item, its price and sold units
export type PricedSiteSupplierOption = PricedSupplierOption<typeof ADDITIONAL_KEYS>;

// What every mode lists the suppliers by
type SiteSupplierPickerProps<TKeys extends string> = DistributiveOmit<
  SelectProps<SupplierSelectFields, TKeys>,
  'optionsEndpoint' | 'fieldKeys' | 'options' | 'params'
> & {
  // Narrows to the suppliers enrolled (or not) at the session site; every supplier of the legal entity when omitted
  enrollmentStatus?: SupplierEnrollmentStatus;
  // Lists only suppliers effectively active at the session site
  activeOnly?: boolean;
  // Marks the suppliers already asked to quote on this purchase
  forPurchaseId?: string;
  // The site the suppliers are listed for, as a shared component passes it to whichever picker its workspace binds; a
  // site's picker always lists them for the session site
  siteId?: string;
};

// Plain mode lists the suppliers; priced mode lists them for an item, each with what it charges today for the item in
// the picker's unit at the session site
export type SiteSupplierSelectorProps =
  | (SiteSupplierPickerProps<typeof ADDITIONAL_KEYS> & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (SiteSupplierPickerProps<PricedSupplierKeys<typeof ADDITIONAL_KEYS>> & {
      mode: typeof SupplierPickerModeValues.PRICED;
      pricedItemId: string;
      pricedUomId?: string;
      pricedUomSymbol?: string;
    });

const FIELD_KEYS = { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'currencyCode' } as const;

const ENROLLMENT_LABELS: Record<SupplierEnrollmentStatus, string> = {
  ENROLLED: 'Enrolled',
  NOT_ENROLLED: 'Not Enrolled',
};

// Currencies, then the enrollment status at the site, then whether it supplies the picker's item there, then a purchasing
// block
function describeSupplier(value: string, option: SiteSupplierOption, supplies = false): string {
  const { currencyCodes, enrollmentStatus, purchasingBlocked } = option.additionals;
  return [
    currencyCodes.join(', ') || value,
    ENROLLMENT_LABELS[enrollmentStatus],
    supplies ? 'Supplies this item' : '',
    purchasingBlocked ? 'Purchasing blocked' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function describePricedSupplier(value: string, option: PricedSiteSupplierOption): string {
  return describeSupplier(value, option, option.additionals.suppliesItem);
}

// The params every mode sends: the enrollment status asked for, for form pickers active suppliers only, and the purchase
// whose quotation requests it marks
function siteParams({
  enrollmentStatus,
  activeOnly,
  forPurchaseId,
}: {
  enrollmentStatus?: SupplierEnrollmentStatus;
  activeOnly: boolean;
  forPurchaseId?: string;
}) {
  return {
    ...(enrollmentStatus ? { enrollmentStatus } : {}),
    ...(activeOnly ? { activeOnly: true } : {}),
    ...(forPurchaseId ? { forPurchaseId } : {}),
  };
}

// Pre-configured Select over the legal entity's suppliers as the session site sees them; form pickers offer only active
// ones. In priced mode each option shows what the supplier charges for the item in the picker's unit at the site
export const SiteSupplierSelector = forwardRef<HTMLButtonElement, SiteSupplierSelectorProps>((props, ref) => {
  if (props.mode === SupplierPickerModeValues.PRICED) {
    const {
      mode,
      enrollmentStatus,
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
        optionsEndpoint="commerce-api/select-api/site-suppliers"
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
          ...siteParams({ enrollmentStatus, activeOnly, forPurchaseId }),
          ...pricedSupplierParams(pricedItemId, pricedUomId),
        }}
        fieldKeys={{ ...FIELD_KEYS, additionalKeys: PRICED_KEYS }}
      />
    );
  }
  const { mode, enrollmentStatus, activeOnly = true, forPurchaseId, siteId, ...rest } = props;
  return (
    <Select<SupplierSelectFields, typeof ADDITIONAL_KEYS>
      ref={ref}
      label="Supplier"
      placeholder="Select supplier"
      searchable
      optionsEndpoint="commerce-api/select-api/site-suppliers"
      transformDescription={describeSupplier}
      {...rest}
      params={siteParams({ enrollmentStatus, activeOnly, forPurchaseId })}
      fieldKeys={{ ...FIELD_KEYS, additionalKeys: ADDITIONAL_KEYS }}
    />
  );
});
SiteSupplierSelector.displayName = 'SiteSupplierSelector';
