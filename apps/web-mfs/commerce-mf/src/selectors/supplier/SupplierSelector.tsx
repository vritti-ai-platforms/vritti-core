import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import {
  type LeSupplierSelectFields,
  type PricedLeSupplierSelectFields,
  SupplierPickerModeValues,
  type SupplierSelectSort,
  type SupplierSelectSource,
} from '@/schemas/suppliers';
import {
  PRICED_SUPPLIER_ADDITIONAL_KEYS,
  pricedSupplierParams,
  SupplierPriceOptionRow,
} from './SupplierPriceOptionRow';

const ADDITIONAL_KEYS = 'partyId,currencyCode,currencyCodes,paymentTermName,purchasingBlocked,supplyingSite' as const;

const PRICED_KEYS = `${ADDITIONAL_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'currencyCode' } as const;

export type LeSupplierOption = SelectedOption<LeSupplierSelectFields, typeof ADDITIONAL_KEYS>;

export type PricedLeSupplierOption = SelectedOption<PricedLeSupplierSelectFields, typeof PRICED_KEYS>;

type LeSupplierInputs = {
  activeOnly?: boolean;
  forPurchaseId?: string;
  siteId?: string;
  // The terms (currencies, payment term) each option carries come from it; priced mode also reads prices in it and lists
  // nothing until it is given
  purchasingOrganizationId?: string;
};

export type SupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<
      LeSupplierSelectFields,
      TKeys,
      SupplierSelectSource,
      typeof ADDITIONAL_KEYS,
      TClearable,
      SupplierSelectSort
    > &
      LeSupplierInputs & { mode?: typeof SupplierPickerModeValues.PLAIN })
  | (SelectorProps<
      LeSupplierSelectFields,
      TKeys,
      SupplierSelectSource,
      typeof ADDITIONAL_KEYS,
      TClearable,
      SupplierSelectSort
    > & {
      mode: typeof SupplierPickerModeValues.ITEM;
      // The suppliers that sell this item, in any unit
      inventoryItemId: string;
      activeOnly?: boolean;
    })
  | (SelectorProps<
      PricedLeSupplierSelectFields,
      TKeys,
      SupplierSelectSource,
      typeof PRICED_KEYS,
      TClearable,
      SupplierSelectSort
    > &
      LeSupplierInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        siteId: string;
        pricedItemId: string;
        pricedUomId?: string;
        pricedUomSymbol?: string;
        pricedOnDate?: string;
      });

// The params every mode sends
function leParams({ activeOnly, forPurchaseId, siteId }: LeSupplierInputs) {
  return {
    ...(activeOnly ? { activeOnly: true } : {}),
    ...(forPurchaseId ? { forPurchaseId } : {}),
    ...(siteId ? { enrolledAtSiteId: siteId } : {}),
  };
}

// The site of ours it is, then currencies, then the payment term in force, then whether it supplies the picker's item at
// the site, then a purchasing block
function describeSupplier(value: string, option: LeSupplierOption, supplies = false): string {
  const { currencyCodes, paymentTermName, purchasingBlocked, supplyingSite } = option.additionals;
  return [
    supplyingSite ? `Internal · ${supplyingSite.name}` : '',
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

const PLAIN_DEFAULTS: SelectorDefaults<
  LeSupplierSelectFields,
  typeof ADDITIONAL_KEYS,
  SupplierSelectSource,
  SupplierSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformDescription: describeSupplier },
};

// The priced defaults: the plain description, and with the picker's unit symbol the supplier's price in that unit
function pricedDefaults(
  pricedUomSymbol: string | undefined,
): SelectorDefaults<PricedLeSupplierSelectFields, typeof PRICED_KEYS, SupplierSelectSource, SupplierSelectSort> {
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

// A legal entity's supplier picker; form pickers offer only active suppliers. In priced mode each option shows what the
// supplier charges for the item in the picker's unit at the site; in item mode it offers the suppliers that sell an item
export function SupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SupplierSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === SupplierPickerModeValues.PRICED) {
    const {
      mode,
      activeOnly = true,
      forPurchaseId,
      siteId,
      purchasingOrganizationId,
      pricedItemId,
      pricedUomId,
      pricedUomSymbol,
      pricedOnDate,
      fieldKeys,
      ...rest
    } = props;
    return (
      <Select<
        PricedLeSupplierSelectFields,
        SelectorKeys<TKeys, typeof PRICED_KEYS>,
        SupplierSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(pricedDefaults(pricedUomSymbol), fieldKeys)}
        {...rest}
        optionsEndpoint={purchasingOrganizationId ? 'commerce-api/select-api/suppliers' : undefined}
        params={{
          mode,
          ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
          ...leParams({ activeOnly, forPurchaseId, siteId }),
          ...pricedSupplierParams(pricedItemId, pricedUomId),
          ...(pricedOnDate ? { onDate: pricedOnDate } : {}),
        }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.ITEM) {
    const { mode, inventoryItemId, activeOnly = true, fieldKeys, ...rest } = props;
    return (
      <Select<
        LeSupplierSelectFields,
        SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
        SupplierSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/suppliers"
        params={{ mode, inventoryItemId, ...(activeOnly ? { activeOnly: true } : {}) }}
      />
    );
  }
  const { mode, activeOnly = true, forPurchaseId, siteId, purchasingOrganizationId, fieldKeys, ...rest } = props;
  return (
    <Select<
      LeSupplierSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      SupplierSelectSource,
      TClearable,
      SupplierSelectSort
    >
      label="Supplier"
      placeholder="Select supplier"
      searchable
      {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/suppliers"
      params={{
        mode: SupplierPickerModeValues.PLAIN,
        ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
        ...leParams({ activeOnly, forPurchaseId, siteId }),
      }}
    />
  );
}
