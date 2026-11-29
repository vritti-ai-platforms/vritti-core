import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import type { SupplierEnrollmentStatus } from '@/schemas/supplier-enrollments';
import {
  type PricedSiteSupplierSelectFields,
  type SiteSupplierSelectFields,
  type SiteSupplierSelectSort,
  type SiteSupplierSelectSource,
  SupplierPickerModeValues,
} from '@/schemas/suppliers';
import {
  PRICED_SUPPLIER_ADDITIONAL_KEYS,
  pricedSupplierParams,
  SupplierPriceOptionRow,
} from '@/selectors/supplier/SupplierPriceOptionRow';

const ADDITIONAL_KEYS =
  'code,currencyCode,currencyCodes,defaultPaymentTermId,paymentTermId,enrollmentStatus,isActive,purchasingBlocked' as const;

const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'code' } as const;

export type SiteSupplierOption = SelectedOption<SiteSupplierSelectFields, typeof ADDITIONAL_KEYS>;

export type PricedSiteSupplierOption = SelectedOption<PricedSiteSupplierSelectFields, typeof PRICED_KEYS>;

type SiteSupplierInputs = {
  enrollmentStatus?: SupplierEnrollmentStatus;
  activeOnly?: boolean;
  forPurchaseId?: string;
  siteId?: string;
};

export type SiteSupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<
      SiteSupplierSelectFields,
      TKeys,
      SiteSupplierSelectSource,
      typeof ADDITIONAL_KEYS,
      TClearable,
      SiteSupplierSelectSort
    > &
      SiteSupplierInputs & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (SelectorProps<
      PricedSiteSupplierSelectFields,
      TKeys,
      SiteSupplierSelectSource,
      typeof PRICED_KEYS,
      TClearable,
      SiteSupplierSelectSort
    > &
      SiteSupplierInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        pricedItemId: string;
        pricedUomId?: string;
        pricedUomSymbol?: string;
      });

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

// The plain description, with whether the supplier supplies the picker's item
function describePricedSupplier(value: string, option: PricedSiteSupplierOption): string {
  return describeSupplier(value, option, option.additionals.suppliesItem);
}

// The params every mode sends: the enrollment status asked for, for form pickers active suppliers only, and the purchase
// whose quotation requests it marks
function siteParams({ enrollmentStatus, activeOnly, forPurchaseId }: Omit<SiteSupplierInputs, 'siteId'>) {
  return {
    ...(enrollmentStatus ? { enrollmentStatus } : {}),
    ...(activeOnly ? { activeOnly: true } : {}),
    ...(forPurchaseId ? { forPurchaseId } : {}),
  };
}

const PLAIN_DEFAULTS: SelectorDefaults<
  SiteSupplierSelectFields,
  typeof ADDITIONAL_KEYS,
  SiteSupplierSelectSource,
  SiteSupplierSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformDescription: describeSupplier },
};

// The priced defaults: the plain description, and with the picker's unit symbol the supplier's price in that unit
function pricedDefaults(
  pricedUomSymbol: string | undefined,
): SelectorDefaults<
  PricedSiteSupplierSelectFields,
  typeof PRICED_KEYS,
  SiteSupplierSelectSource,
  SiteSupplierSelectSort
> {
  return {
    fieldKeys: { ...FIELD_KEYS, additionalKeys: PRICED_KEYS },
    rendering: {
      transformDescription: describePricedSupplier,
      ...(pricedUomSymbol
        ? {
            renderOption: (row) => (
              <SupplierPriceOptionRow
                {...row}
                description={describePricedSupplier(row.option.description ?? '', row.option)}
                uomSymbol={pricedUomSymbol}
              />
            ),
          }
        : {}),
    },
  };
}

// The legal entity's suppliers as the session site sees them; form pickers offer only active ones. In priced mode each
// option shows what the supplier charges for the item in the picker's unit at the site. A site's picker always lists
// them for the session site, so the siteId a shared component passes is not sent
export function SiteSupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SiteSupplierSelectorProps<TKeys, TClearable>,
) {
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
      fieldKeys,
      ...rest
    } = props;
    return (
      <Select<
        PricedSiteSupplierSelectFields,
        SelectorKeys<TKeys, typeof PRICED_KEYS>,
        SiteSupplierSelectSource,
        TClearable,
        SiteSupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(pricedDefaults(pricedUomSymbol), fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/site-suppliers"
        params={{
          mode,
          ...siteParams({ enrollmentStatus, activeOnly, forPurchaseId }),
          ...pricedSupplierParams(pricedItemId, pricedUomId),
        }}
      />
    );
  }
  const { mode, enrollmentStatus, activeOnly = true, forPurchaseId, siteId, fieldKeys, ...rest } = props;
  return (
    <Select<
      SiteSupplierSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      SiteSupplierSelectSource,
      TClearable,
      SiteSupplierSelectSort
    >
      label="Supplier"
      placeholder="Select supplier"
      searchable
      {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/site-suppliers"
      params={{ mode: SupplierPickerModeValues.PLAIN, ...siteParams({ enrollmentStatus, activeOnly, forPurchaseId }) }}
    />
  );
}
