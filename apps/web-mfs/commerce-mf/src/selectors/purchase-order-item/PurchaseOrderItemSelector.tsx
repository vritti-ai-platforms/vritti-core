import { formatCurrency } from '@vritti/quantum-ui/money';
import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  PurchaseOrderItemSelectFields,
  PurchaseOrderItemSelectSort,
  PurchaseOrderItemSelectSource,
} from '@/schemas/purchase-orders';

const ADDITIONAL_KEYS = 'symbol,inventoryItemId,uomId,unitPrice,currencyCode' as const;

export type PurchaseOrderItemOption = SelectedOption<PurchaseOrderItemSelectFields, typeof ADDITIONAL_KEYS>;

export type PurchaseOrderItemSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  PurchaseOrderItemSelectFields,
  TKeys,
  PurchaseOrderItemSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  PurchaseOrderItemSelectSort
> & {
  purchaseOrderId: string;
};

// The item name, then its price per order unit
function labelLine(label: string, option: PurchaseOrderItemOption): string {
  const baseLabel = label.replace(/\s-\s[^-]+$/, '');
  const uom = option.additionals.symbol.trim();
  const unitPrice = formatCurrency(option.additionals.unitPrice, option.additionals.currencyCode);
  return uom ? `${baseLabel} - ${unitPrice}/${uom}` : `${baseLabel} - ${unitPrice}`;
}

// Humanises the `inventory_items.tracking` enum that the backend serves as the option description
function describeTracking(value: string): string {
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

const DEFAULTS: SelectorDefaults<
  PurchaseOrderItemSelectFields,
  typeof ADDITIONAL_KEYS,
  PurchaseOrderItemSelectSource,
  PurchaseOrderItemSelectSort
> = {
  fieldKeys: {
    valueKey: 'id',
    labelKey: 'name',
    descriptionKey: 'tracking',
    groupIdKey: 'categoryId',
    additionalKeys: ADDITIONAL_KEYS,
  },
  rendering: { transformLabel: labelLine, transformDescription: describeTracking },
};

// A picker over one purchase order's lines, each labelled with its price per order unit
export function PurchaseOrderItemSelector<TKeys extends string = never, TClearable extends boolean = false>({
  purchaseOrderId,
  fieldKeys,
  ...props
}: PurchaseOrderItemSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      PurchaseOrderItemSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      PurchaseOrderItemSelectSource,
      TClearable,
      PurchaseOrderItemSelectSort
    >
      label="Purchase Order Item"
      placeholder="Select item from purchase order"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/purchase-order-items"
      params={{ purchaseOrderId }}
    />
  );
}
