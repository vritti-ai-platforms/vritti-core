import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
import { formatCurrency } from '@vritti/quantum-ui/money';
import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  type SingleSelectOptionRenderProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import { Check, Gift } from 'lucide-react';
import type React from 'react';
import {
  SupplierItemPickerModeValues,
  type SupplierItemSelectFields,
  type SupplierItemSelectSort,
  type SupplierItemSelectSource,
} from '@/schemas/suppliers';

export type SupplierItemInputs = {
  supplierId?: string;
  purchaseOrderId?: string;
  excludeOnGoodsReceiptId?: string;
};

const ADDITIONAL_KEYS =
  'symbol,unitPrice,currencyCode,schemeBuyQty,schemeFreeQty,hasScheme,allowDecimal,inventoryItemId,uomId,minOrderQuantity' as const;

const PLAIN_ADDITIONAL_KEYS = 'symbol,allowDecimal,inventoryItemId,uomId' as const;

export type SupplierItemOption = SelectedOption<SupplierItemSelectFields, typeof ADDITIONAL_KEYS>;

export type PlainSupplierItemOption = SelectedOption<SupplierItemSelectFields, typeof PLAIN_ADDITIONAL_KEYS>;

export type SupplierItemSelectorProps<TKeys extends string = never, TClearable extends boolean = false> =
  | (SelectorProps<
      SupplierItemSelectFields,
      TKeys,
      SupplierItemSelectSource,
      typeof ADDITIONAL_KEYS,
      TClearable,
      SupplierItemSelectSort
    > &
      SupplierItemInputs & { mode?: typeof SupplierItemPickerModeValues.PRICED })
  | (SelectorProps<
      SupplierItemSelectFields,
      TKeys,
      SupplierItemSelectSource,
      typeof PLAIN_ADDITIONAL_KEYS,
      TClearable,
      SupplierItemSelectSort
    > & { mode: typeof SupplierItemPickerModeValues.PLAIN; supplierId: string })
  | (SelectorProps<
      SupplierItemSelectFields,
      TKeys,
      SupplierItemSelectSource,
      typeof PLAIN_ADDITIONAL_KEYS,
      TClearable,
      SupplierItemSelectSort
    > & { mode: typeof SupplierItemPickerModeValues.QUOTATION; quotationId: string });

// The query params for the inputs given — one supplier's items, those a purchase order or goods receipt lacks yet
export function supplierItemParams({ supplierId, purchaseOrderId, excludeOnGoodsReceiptId }: SupplierItemInputs) {
  return {
    mode: SupplierItemPickerModeValues.PRICED,
    ...(supplierId ? { supplierId } : {}),
    ...(purchaseOrderId ? { purchaseOrderId } : {}),
    ...(excludeOnGoodsReceiptId ? { excludeOnGoodsReceiptId } : {}),
  };
}

// The parts of an option the label and the row are built from; the price is absent when none is in force
function optionParts(option: SupplierItemOption) {
  const { unitPrice, currencyCode, symbol, hasScheme, schemeBuyQty, schemeFreeQty } = option.additionals;
  return {
    name: option.label.replace(/\s-\s[^-]+$/, ''),
    uom: symbol.trim(),
    price: unitPrice != null && currencyCode != null ? formatCurrency(unitPrice, currencyCode) : null,
    scheme:
      hasScheme && schemeBuyQty != null && schemeFreeQty != null ? `${schemeBuyQty} + ${schemeFreeQty} free` : null,
  };
}

// The closed field's text: "Item (uom) · price"
function labelSupplierItem(_label: string, option: SupplierItemOption): string {
  const { name, uom, price } = optionParts(option);
  const item = uom ? `${name} (${uom})` : name;
  return price ? `${item} · ${price}` : item;
}

// The closed field's and the option's text in plain mode: "Item (uom)"
export function labelPlainSupplierItem(
  label: string,
  option: { additionals: Pick<SupplierItemSelectFields, 'symbol'> },
): string {
  const uom = option.additionals.symbol.trim();
  return uom ? `${label} (${uom})` : label;
}

// Humanises the inventory_items.tracking enum served as the option description
export function describeTracking(value: string): string {
  switch (value) {
    case 'QUANTITY':
      return 'Quantity';
    case 'LOT':
      return 'Lot';
    case 'SERIAL':
      return 'Serial';
    case 'LOT_SERIAL':
      return 'Lot + Serial';
    default:
      return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

// Item name over its unit, tracking and scheme; the price per unit on the right, or "No price" when none is in force
function SupplierItemOptionRow({ option, selected, onSelect }: SingleSelectOptionRenderProps<SupplierItemOption>) {
  const { name, uom, price, scheme } = optionParts(option);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  }

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      className={cn(
        'relative flex w-full cursor-default items-center gap-3 rounded-md py-2 pr-8 pl-2 text-sm outline-hidden select-none',
        'hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent',
        selected && 'bg-accent/50',
      )}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name || '—'}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {uom && (
            <Badge variant="outline" className="px-1.5 py-0 font-mono text-xs">
              {uom}
            </Badge>
          )}
          {option.description && <span>{describeTracking(option.description)}</span>}
          {scheme && (
            <Badge variant="success" className="gap-1 px-1.5 py-0 text-xs">
              <Gift className="size-3" />
              {scheme}
            </Badge>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right">
        {price ? (
          <>
            <span className="block font-mono text-sm tabular-nums">{price}</span>
            {uom && <span className="block text-xs text-muted-foreground">per {uom}</span>}
          </>
        ) : (
          <span className="text-xs italic text-muted-foreground">No price</span>
        )}
      </span>
      <span className="absolute right-2 flex size-4 items-center justify-center">
        {selected && <Check className="size-4" />}
      </span>
    </div>
  );
}

const DEFAULTS: SelectorDefaults<
  SupplierItemSelectFields,
  typeof ADDITIONAL_KEYS,
  SupplierItemSelectSource,
  SupplierItemSelectSort
> = {
  fieldKeys: {
    valueKey: 'id',
    labelKey: 'name',
    descriptionKey: 'tracking',
    groupIdKey: 'categoryId',
    additionalKeys: ADDITIONAL_KEYS,
  },
  rendering: {
    transformLabel: labelSupplierItem,
    transformDescription: describeTracking,
    renderOption: (rowProps) => <SupplierItemOptionRow {...rowProps} />,
  },
};

const PLAIN_DEFAULTS: SelectorDefaults<
  SupplierItemSelectFields,
  typeof PLAIN_ADDITIONAL_KEYS,
  SupplierItemSelectSource,
  SupplierItemSelectSort
> = {
  fieldKeys: {
    valueKey: 'id',
    labelKey: 'name',
    descriptionKey: 'tracking',
    groupIdKey: 'categoryId',
    additionalKeys: PLAIN_ADDITIONAL_KEYS,
  },
  rendering: {
    transformLabel: labelPlainSupplierItem,
    transformDescription: describeTracking,
  },
};

// A supplier item picker: priced shows each option's unit, tracking, scheme and the price in force; plain only one
// supplier's items in their units; quotation the quotation's supplier's items in their units it can take another line for
export function SupplierItemSelector<TKeys extends string = never, TClearable extends boolean = false>(
  props: SupplierItemSelectorProps<TKeys, TClearable>,
) {
  if (props.mode === SupplierItemPickerModeValues.PLAIN) {
    const { mode, supplierId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierItemSelectFields,
        SelectorKeys<TKeys, typeof PLAIN_ADDITIONAL_KEYS>,
        SupplierItemSelectSource,
        TClearable,
        SupplierItemSelectSort
      >
        label="Supplier Item"
        placeholder="Select supplier item"
        searchable
        {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/supplier-items"
        params={{ mode, supplierId }}
      />
    );
  }
  if (props.mode === SupplierItemPickerModeValues.QUOTATION) {
    const { mode, quotationId, fieldKeys, ...rest } = props;
    return (
      <Select<
        SupplierItemSelectFields,
        SelectorKeys<TKeys, typeof PLAIN_ADDITIONAL_KEYS>,
        SupplierItemSelectSource,
        TClearable,
        SupplierItemSelectSort
      >
        label="Supplier Item"
        placeholder="Select supplier item"
        searchable
        {...selectorProps(PLAIN_DEFAULTS, fieldKeys)}
        {...rest}
        optionsEndpoint="commerce-api/select-api/supplier-items"
        params={{ mode, quotationId }}
      />
    );
  }
  const { mode, supplierId, purchaseOrderId, excludeOnGoodsReceiptId, fieldKeys, ...rest } = props;
  return (
    <Select<
      SupplierItemSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      SupplierItemSelectSource,
      TClearable,
      SupplierItemSelectSort
    >
      label="Supplier Item"
      placeholder="Select supplier item"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...rest}
      optionsEndpoint="commerce-api/select-api/supplier-items"
      params={supplierItemParams({ supplierId, purchaseOrderId, excludeOnGoodsReceiptId })}
    />
  );
}
