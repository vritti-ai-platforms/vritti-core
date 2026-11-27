import { type ClearableSelectProps, Select, type SelectedOption } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { PurchaseOrderSelectFields } from '@/schemas/purchase-orders';

const ADDITIONAL_KEYS = 'currencyCode,exchangeRate' as const;

// A purchase order picker's option: the order's currency and its rate to the legal entity's
export type PurchaseOrderOption = SelectedOption<PurchaseOrderSelectFields, typeof ADDITIONAL_KEYS>;

export type PurchaseOrderSelectorProps = DistributiveOmit<
  ClearableSelectProps<PurchaseOrderSelectFields, typeof ADDITIONAL_KEYS>,
  'optionsEndpoint' | 'fieldKeys' | 'options'
>;

const FIELD_KEYS = { valueKey: 'id', labelKey: 'poNumber', additionalKeys: ADDITIONAL_KEYS } as const;

export const PurchaseOrderSelector = forwardRef<HTMLButtonElement, PurchaseOrderSelectorProps>((props, ref) => (
  <Select<PurchaseOrderSelectFields, typeof ADDITIONAL_KEYS>
    ref={ref}
    label="Purchase Order"
    placeholder="Select purchase order"
    searchable
    clearable
    optionsEndpoint="commerce-api/select-api/purchase-orders"
    {...props}
    fieldKeys={FIELD_KEYS}
  />
));
PurchaseOrderSelector.displayName = 'PurchaseOrderSelector';
