import { formatCurrency } from '@vritti/quantum-ui/money';
import { Select, type SelectedOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { PurchaseOrderItemSelectFields } from '@/schemas/purchase-orders';

const ADDITIONAL_KEYS = 'symbol,inventoryItemId,uomId,unitPrice,currencyCode' as const;

// A purchase order line picker's option: the line's item, unit and price
export type PurchaseOrderItemOption = SelectedOption<PurchaseOrderItemSelectFields, typeof ADDITIONAL_KEYS>;

export type PurchaseOrderItemSelectorParams = {
  purchaseOrderId: string;
};

export type PurchaseOrderItemSelectorProps = DistributiveOmit<
  SelectProps<PurchaseOrderItemSelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'params' | 'fieldKeys' | 'options'
> & {
  params: PurchaseOrderItemSelectorParams;
};

const FIELD_KEYS = {
  valueKey: 'id',
  labelKey: 'name',
  descriptionKey: 'tracking',
  groupIdKey: 'categoryId',
  additionalKeys: ADDITIONAL_KEYS,
} as const;

function defaultTransformLabel(label: string, option: PurchaseOrderItemOption): string {
  const baseLabel = label.replace(/\s-\s[^-]+$/, '');
  const uom = option.additionals.symbol.trim();
  const unitPrice = formatCurrency(option.additionals.unitPrice, option.additionals.currencyCode);
  return uom ? `${baseLabel} - ${unitPrice}/${uom}` : `${baseLabel} - ${unitPrice}`;
}

// Humanises the `inventory_items.tracking` enum that the backend serves as the option description.
function defaultTransformDescription(value: string): string {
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

export const PurchaseOrderItemSelector = forwardRef<HTMLButtonElement, PurchaseOrderItemSelectorProps>(
  ({ params, ...props }, ref) => (
    <Select<PurchaseOrderItemSelectFields, typeof ADDITIONAL_KEYS>
      ref={ref}
      label="Purchase Order Item"
      placeholder="Select item from purchase order"
      searchable
      optionsEndpoint="commerce-api/select-api/purchase-order-items"
      params={params}
      transformLabel={defaultTransformLabel}
      transformDescription={defaultTransformDescription}
      {...props}
      fieldKeys={FIELD_KEYS}
    />
  ),
);
PurchaseOrderItemSelector.displayName = 'PurchaseOrderItemSelector';
