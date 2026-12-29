import { formatISO, parseISO, subDays } from '@vritti/quantum-ui/date-fns';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type { NoAdditionalKeys, NoSelectFields, SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import type { DeliveryCostCategory } from '@/schemas/delivery-costs';
import {
  type PricedSupplierSelectFields,
  type SupplierDocumentPickerMode,
  type SupplierListSelectFields,
  type SupplierListSelectSource,
  SupplierPickerModeValues,
  type SupplierSelectSort,
  type SupplierSelectSource,
  type SupplierTermsSelectFields,
} from '@/schemas/suppliers';
import {
  PRICED_SUPPLIER_ADDITIONAL_KEYS,
  pricedSupplierParams,
  SupplierPriceOptionRow,
} from './SupplierPriceOptionRow';
import {
  documentPickerHeader,
  type PricedSupplierFilterInputs,
  pricedSupplierPickerHeader,
  SUPPLIER_PICKER_HEADER,
} from './supplierPickerHeader';

const LIST_KEYS = 'partyId,purchasingBlocked,supplyingSite' as const;

const TERMS_KEYS = `${LIST_KEYS},currencyCode,currencyCodes,paymentTermName` as const;

const PRICED_KEYS = `${TERMS_KEYS},${PRICED_SUPPLIER_ADDITIONAL_KEYS}` as const;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'currencyCode' } as const;

export type SupplierListOption = SelectedOption<SupplierListSelectFields, typeof LIST_KEYS>;

export type SupplierTermsOption = SelectedOption<SupplierTermsSelectFields, typeof TERMS_KEYS>;

export type PricedSupplierListOption = SelectedOption<PricedSupplierSelectFields, typeof PRICED_KEYS>;

type ListProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  SupplierListSelectFields,
  TKeys,
  SupplierListSelectSource,
  typeof LIST_KEYS,
  TClearable,
  SupplierSelectSort
>;

type TermsProps<TKeys extends string, TClearable extends boolean> = SelectorProps<
  SupplierTermsSelectFields,
  TKeys,
  SupplierSelectSource,
  typeof TERMS_KEYS,
  TClearable,
  SupplierSelectSort
>;

export type SupplierSelectorProps<TKeys extends string = never, TClearable extends boolean = false> = (
  | (ListProps<TKeys, TClearable> & {
      // Every supplier, inactive ones too
      mode: typeof SupplierPickerModeValues.ALL;
    })
  | (ListProps<TKeys, TClearable> & {
      mode: typeof SupplierPickerModeValues.ITEM;
      // The suppliers that sell this item, in any unit
      inventoryItemId: string;
      activeOnly?: boolean;
    })
  | (ListProps<TKeys, TClearable> & {
      // The active suppliers an item can be set up for
      mode: typeof SupplierPickerModeValues.NEW_ITEM_SUPPLIER;
    })
  | (ListProps<TKeys, TClearable> & {
      // The active suppliers this purchasing organization or legal entity has not enrolled yet
      mode: typeof SupplierPickerModeValues.ENROLLABLE;
    })
  | (TermsProps<TKeys, TClearable> & {
      // The suppliers that document can be entered for
      mode: SupplierDocumentPickerMode;
      // Lists nothing until it is given
      purchasingOrganizationId: string | undefined;
    })
  | (TermsProps<TKeys, TClearable> & {
      // The outside suppliers this purchasing organization can enter a quotation for
      mode: typeof SupplierPickerModeValues.QUOTATION;
    })
  | (TermsProps<TKeys, TClearable> & {
      // The outside suppliers that can quote any of the purchase's items still to allocate
      mode: typeof SupplierPickerModeValues.QUOTATION_REQUEST;
      purchaseId: string;
    })
  | (SelectorProps<NoSelectFields, TKeys, SupplierSelectSource, NoAdditionalKeys, TClearable, SupplierSelectSort> & {
      // The active carriers (freight), insurers (insurance) or customs agents (customs), who may bill the cost of any
      // order or import
      mode: typeof SupplierPickerModeValues.BILLER;
      // Lists nothing until it is given
      category: DeliveryCostCategory | undefined;
      excludeId?: string;
      // Also lists the suppliers whose goods are on this import
      importConsignmentId?: string;
    })
  | (SelectorProps<
      PricedSupplierSelectFields,
      TKeys,
      SupplierSelectSource,
      typeof PRICED_KEYS,
      TClearable,
      SupplierSelectSort
    > &
      PricedSupplierFilterInputs & {
        mode: typeof SupplierPickerModeValues.PRICED;
        siteId: string;
        // Lists nothing until it is given
        purchasingOrganizationId?: string;
        activeOnly?: boolean;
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

// The site of ours it is, then its code, then a purchasing block
function describeListed(value: string, option: SupplierListOption): string {
  const { purchasingBlocked, supplyingSite } = option.additionals;
  return [supplyingSite ? `Internal · ${supplyingSite.name}` : '', value, purchasingBlocked ? 'Purchasing blocked' : '']
    .filter(Boolean)
    .join(' · ');
}

// The site of ours it is, then currencies, then the payment term in force, then whether it supplies the picker's item at
// the site, then a purchasing block
function describeSupplier(value: string, option: SupplierTermsOption, supplies = false): string {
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
  option: PricedSupplierListOption,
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

const LIST_DEFAULTS: SelectorDefaults<
  SupplierListSelectFields,
  typeof LIST_KEYS,
  SupplierListSelectSource,
  SupplierSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'displayName', descriptionKey: 'code', additionalKeys: LIST_KEYS },
  rendering: { transformDescription: describeListed },
};

const TERMS_DEFAULTS: SelectorDefaults<
  SupplierTermsSelectFields,
  typeof TERMS_KEYS,
  SupplierSelectSource,
  SupplierSelectSort
> = {
  fieldKeys: { ...FIELD_KEYS, additionalKeys: TERMS_KEYS },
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
): SelectorDefaults<PricedSupplierSelectFields, typeof PRICED_KEYS, SupplierSelectSource, SupplierSelectSort> {
  const describe = (value: string, option: PricedSupplierListOption) =>
    describePricedSupplier(value, option, orderByOf);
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

// A supplier picker for the job its mode names: the server decides who each lists. A picker that buys in a purchasing org
// describes a supplier by its terms there, priced also by what it charges for the item, and every other one by its code.
// Only a mode that may list our own sites has the filter for them
export function SupplierSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SupplierSelectorProps<TKeys, TClearable>,
) {
  const fmt = useFormatters();
  if (props.mode === SupplierPickerModeValues.PRICED) {
    const {
      neededBy,
      mode,
      activeOnly = true,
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
        PricedSupplierSelectFields,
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
          enrolledAtSiteId: siteId,
          ...(activeOnly ? { activeOnly: true } : {}),
          ...pricedSupplierParams(pricedItemId, pricedUomId, pricedQuantity),
          ...(pricedOnDate ? { onDate: pricedOnDate } : {}),
        }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.BILLER) {
    const { mode, category, excludeId, importConsignmentId, fieldKeys, ...rest } = props;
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
        params={{
          mode,
          ...(category ? { category } : {}),
          ...(excludeId ? { excludeIds: excludeId } : {}),
          ...(importConsignmentId ? { importConsignmentId } : {}),
        }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.ITEM) {
    const { mode, inventoryItemId, activeOnly = true, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierListSelectFields,
        SelectorKeys<TKeys, typeof LIST_KEYS>,
        SupplierListSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(LIST_DEFAULTS, fieldKeys)}
        {...rest}
        header={SUPPLIER_PICKER_HEADER}
        optionsEndpoint="commerce-api/select-api/suppliers"
        params={{ mode, inventoryItemId, ...(activeOnly ? { activeOnly: true } : {}) }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.QUOTATION) {
    const { mode, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierTermsSelectFields,
        SelectorKeys<TKeys, typeof TERMS_KEYS>,
        SupplierSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(TERMS_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/suppliers"
        params={{ mode }}
      />
    );
  }
  if (props.mode === SupplierPickerModeValues.QUOTATION_REQUEST) {
    const { mode, purchaseId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierTermsSelectFields,
        SelectorKeys<TKeys, typeof TERMS_KEYS>,
        SupplierSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(TERMS_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/suppliers"
        params={{ mode, purchaseId }}
      />
    );
  }
  if (
    props.mode === SupplierPickerModeValues.ALL ||
    props.mode === SupplierPickerModeValues.NEW_ITEM_SUPPLIER ||
    props.mode === SupplierPickerModeValues.ENROLLABLE
  ) {
    const { mode, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierListSelectFields,
        SelectorKeys<TKeys, typeof LIST_KEYS>,
        SupplierListSelectSource,
        TClearable,
        SupplierSelectSort
      >
        label="Supplier"
        placeholder="Select supplier"
        searchable
        {...selectorProps(LIST_DEFAULTS, fieldKeys)}
        {...rest}
        header={SUPPLIER_PICKER_HEADER}
        optionsEndpoint="commerce-api/select-api/suppliers"
        params={{ mode }}
      />
    );
  }
  const { mode, purchasingOrganizationId, fieldKeys, ...rest } = props;
  return (
    <Select<
      SupplierTermsSelectFields,
      SelectorKeys<TKeys, typeof TERMS_KEYS>,
      SupplierSelectSource,
      TClearable,
      SupplierSelectSort
    >
      label="Supplier"
      placeholder="Select supplier"
      searchable
      {...selectorProps(TERMS_DEFAULTS, fieldKeys)}
      {...rest}
      header={documentPickerHeader(mode)}
      optionsEndpoint={purchasingOrganizationId ? 'commerce-api/select-api/suppliers' : undefined}
      params={{ mode, ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}) }}
    />
  );
}
