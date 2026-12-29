import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import {
  type PricedSiteSupplierSelectFields,
  type SiteSupplierSelectFields,
  type SiteSupplierSelectSort,
  type SiteSupplierSelectSource,
  type SupplierDocumentPickerMode,
  SupplierPickerModeValues,
} from '@/schemas/suppliers';
import {
  PRICED_SUPPLIER_ADDITIONAL_KEYS,
  pricedSupplierParams,
  SupplierPriceOptionRow,
} from '@/selectors/supplier/SupplierPriceOptionRow';
import {
  documentPickerHeader,
  type PricedSupplierFilterInputs,
  pricedSupplierPickerHeader,
} from '@/selectors/supplier/supplierPickerHeader';

const ADDITIONAL_KEYS =
  'code,currencyCode,currencyCodes,paymentTermId,isActive,purchasingBlocked,supplyingSite' as const;

const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'code' } as const;

export type SiteSupplierOption = SelectedOption<SiteSupplierSelectFields, typeof ADDITIONAL_KEYS>;

export type PricedSiteSupplierOption = SelectedOption<PricedSiteSupplierSelectFields, typeof PRICED_KEYS>;

type SiteSupplierInputs = {
  // The purchasing org serving the site whose suppliers to list, with their terms and prices there; nothing until given
  purchasingOrganizationId?: string;
};

export type SiteSupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = (
  | (SelectorProps<
      SiteSupplierSelectFields,
      TKeys,
      SiteSupplierSelectSource,
      typeof ADDITIONAL_KEYS,
      TClearable,
      SiteSupplierSelectSort
    > &
      SiteSupplierInputs & {
        // The document the supplier is picked for
        mode: SupplierDocumentPickerMode;
      })
  | (SelectorProps<
      PricedSiteSupplierSelectFields,
      TKeys,
      SiteSupplierSelectSource,
      typeof PRICED_KEYS,
      TClearable,
      SiteSupplierSelectSort
    > &
      SiteSupplierInputs &
      PricedSupplierFilterInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        activeOnly?: boolean;
        pricedItemId: string;
        pricedUomId?: string;
        pricedUomSymbol?: string;
        // How much of the unit is ordered: each price is then the one that quantity gets
        pricedQuantity?: number;
      })
) & {
  // Each mode brings its own filters
  header?: never;
};

// The site of ours it is, then currencies, then whether it supplies the picker's item there, then a purchasing block
function describeSupplier(value: string, option: SiteSupplierOption, supplies = false): string {
  const { currencyCodes, purchasingBlocked, supplyingSite } = option.additionals;
  return [
    supplyingSite ? `Internal · ${supplyingSite.name}` : '',
    currencyCodes.join(', ') || value,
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

const DOCUMENT_DEFAULTS: SelectorDefaults<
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

// The suppliers of a purchasing org serving the session site, with their terms there, for the document its mode names;
// nothing is listed until the purchasing org is given. In priced mode each option shows what the supplier charges for
// the item in the picker's unit at the site
export function SiteSupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SiteSupplierSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === SupplierPickerModeValues.PRICED) {
    const {
      mode,
      activeOnly = true,
      purchasingOrganizationId,
      pricedItemId,
      pricedUomId,
      pricedUomSymbol,
      pricedQuantity,
      suppliersMustSupplyItem,
      onPricedUomChange,
      pricedUomSupplierId,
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
        header={pricedSupplierPickerHeader({
          pricedItemId,
          pricedUomId,
          suppliersMustSupplyItem,
          onPricedUomChange,
          pricedUomSupplierId,
        })}
        optionsEndpoint={purchasingOrganizationId ? 'commerce-api/select-api/site-suppliers' : undefined}
        params={{
          mode,
          ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
          ...(activeOnly ? { activeOnly: true } : {}),
          ...pricedSupplierParams(pricedItemId, pricedUomId, pricedQuantity),
        }}
      />
    );
  }
  const { mode, purchasingOrganizationId, fieldKeys, ...rest } = props;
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
      {...selectorProps(DOCUMENT_DEFAULTS, fieldKeys)}
      {...rest}
      header={documentPickerHeader(mode)}
      optionsEndpoint={purchasingOrganizationId ? 'commerce-api/select-api/site-suppliers' : undefined}
      params={{
        mode,
        ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
      }}
    />
  );
}
