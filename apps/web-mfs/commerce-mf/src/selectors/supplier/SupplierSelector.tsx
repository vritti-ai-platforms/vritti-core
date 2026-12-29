import { formatISO, parseISO, subDays } from '@vritti/quantum-ui/date-fns';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { NoAdditionalKeys, NoSelectFields, SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import type { DeliveryCostCategory } from '@/schemas/delivery-costs';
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
import {
  type PricedSupplierFilterInputs,
  pricedSupplierPickerHeader,
  SUPPLIER_PICKER_HEADER,
} from './supplierPickerHeader';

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

export type SupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = (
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
      LeSupplierSelectFields,
      TKeys,
      SupplierSelectSource,
      typeof ADDITIONAL_KEYS,
      TClearable,
      SupplierSelectSort
    > & {
      // The active suppliers this purchasing organization or legal entity has not enrolled yet
      mode: typeof SupplierPickerModeValues.ENROLLABLE;
    })
  | (SelectorProps<NoSelectFields, TKeys, SupplierSelectSource, NoAdditionalKeys, TClearable, SupplierSelectSort> & {
      // The active carriers (freight) or customs agents (customs), who may bill any order's delivery cost
      mode: typeof SupplierPickerModeValues.BILLER;
      // Lists nothing until it is given
      category: DeliveryCostCategory | undefined;
      excludeId?: string;
    })
  | (SelectorProps<
      PricedLeSupplierSelectFields,
      TKeys,
      SupplierSelectSource,
      typeof PRICED_KEYS,
      TClearable,
      SupplierSelectSort
    > &
      LeSupplierInputs &
      PricedSupplierFilterInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        siteId: string;
        pricedItemId: string;
        pricedUomId?: string;
        pricedUomSymbol?: string;
        // How much of the unit is ordered: each price is then the one that quantity gets
        pricedQuantity?: number;
        pricedOnDate?: string;
        // When the item is needed: each option also says the day it must be ordered by, by its lead time
        neededBy?: string;
      })
) & {
  // Each mode brings its own filters
  header?: never;
};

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

// The plain description, then the supplier's lead time for the item and, when the item's needed-by date is known, the day
// it must be ordered by
function describePricedSupplier(
  value: string,
  option: PricedLeSupplierOption,
  orderByOf: ((leadTimeDays: number) => string) | undefined,
): string {
  const { leadTimeDays } = option.additionals;
  return [
    describeSupplier(value, option, option.additionals.suppliesItem),
    leadTimeDays === null ? '' : `${pluralize('day', leadTimeDays, true)} lead time`,
    leadTimeDays === null || !orderByOf ? '' : `order by ${orderByOf(leadTimeDays)}`,
  ]
    .filter(Boolean)
    .join(' · ');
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

const BILLER_DEFAULTS: SelectorDefaults<NoSelectFields, NoAdditionalKeys, SupplierSelectSource, SupplierSelectSort> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'code' },
};

// The priced defaults: the plain description with the lead time (and order-by day), and with the picker's unit symbol the
// supplier's price in that unit
function pricedDefaults(
  pricedUomSymbol: string | undefined,
  orderByOf: ((leadTimeDays: number) => string) | undefined,
): SelectorDefaults<PricedLeSupplierSelectFields, typeof PRICED_KEYS, SupplierSelectSource, SupplierSelectSort> {
  const describe = (value: string, option: PricedLeSupplierOption) => describePricedSupplier(value, option, orderByOf);
  return {
    fieldKeys: { ...FIELD_KEYS, additionalKeys: PRICED_KEYS },
    rendering: {
      transformDescription: describe,
      ...(pricedUomSymbol
        ? {
            renderOption: (row) => (
              <SupplierPriceOptionRow
                {...row}
                description={describe(row.option.description ?? '', row.option)}
                uomSymbol={pricedUomSymbol}
              />
            ),
          }
        : {}),
    },
  };
}

// A legal entity's supplier picker; form pickers offer only active suppliers. In priced mode each option shows what the
// supplier charges for the item in the picker's unit at the site; in item mode it offers the suppliers that sell an item;
// in biller mode the carriers or customs agents.
// Each mode brings its own filters
export function SupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SupplierSelectorProps<TKeys, TClearable>,
) {
  const fmt = useFormatters();
  if (props.mode === SupplierPickerModeValues.PRICED) {
    const {
      neededBy,
      mode,
      activeOnly = true,
      forPurchaseId,
      siteId,
      purchasingOrganizationId,
      pricedItemId,
      pricedUomId,
      pricedUomSymbol,
      pricedQuantity,
      suppliersMustSupplyItem,
      onPricedUomChange,
      pricedUomSupplierId,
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
        {...selectorProps(
          pricedDefaults(
            pricedUomSymbol,
            neededBy
              ? (leadTimeDays) =>
                  `${fmt.date(formatISO(subDays(parseISO(neededBy), leadTimeDays), { representation: 'date' })).primary}`
              : undefined,
          ),
          fieldKeys,
        )}
        {...rest}
        header={pricedSupplierPickerHeader({
          pricedItemId,
          pricedUomId,
          suppliersMustSupplyItem,
          onPricedUomChange,
          pricedUomSupplierId,
        })}
        optionsEndpoint={purchasingOrganizationId ? 'commerce-api/select-api/suppliers' : undefined}
        params={{
          mode,
          ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
          ...leParams({ activeOnly, forPurchaseId, siteId }),
          ...pricedSupplierParams(pricedItemId, pricedUomId, pricedQuantity),
          ...(pricedOnDate ? { onDate: pricedOnDate } : {}),
        }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.ENROLLABLE) {
    const { mode, fieldKeys, ...rest } = props;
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
        header={SUPPLIER_PICKER_HEADER}
        optionsEndpoint="commerce-api/select-api/suppliers"
        params={{ mode }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.BILLER) {
    const { mode, category, excludeId, fieldKeys, ...rest } = props;
    return (
      <Select<
        NoSelectFields,
        SelectorKeys<TKeys, NoAdditionalKeys>,
        SupplierSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(BILLER_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint={category ? 'commerce-api/select-api/suppliers' : undefined}
        params={{ mode, ...(category ? { category } : {}), ...(excludeId ? { excludeIds: excludeId } : {}) }}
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
        header={SUPPLIER_PICKER_HEADER}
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
      header={SUPPLIER_PICKER_HEADER}
      optionsEndpoint="commerce-api/select-api/suppliers"
      params={{
        mode: SupplierPickerModeValues.PLAIN,
        ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
        ...leParams({ activeOnly, forPurchaseId, siteId }),
      }}
    />
  );
}
