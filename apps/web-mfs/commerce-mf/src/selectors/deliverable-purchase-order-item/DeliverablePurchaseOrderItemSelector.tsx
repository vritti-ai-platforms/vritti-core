import type { SelectedOption, SelectorKeys } from '@vritti/quantum-ui/Select';
import { Select, type SelectorDefaults, type SelectorProps, selectorProps } from '@vritti/quantum-ui/Select';
import type {
  DeliverablePurchaseOrderItemSelectFields,
  DeliverablePurchaseOrderItemSelectSort,
  DeliverablePurchaseOrderItemSelectSource,
} from '@/schemas/inbound-deliveries';

const ADDITIONAL_KEYS =
  'poNumber,uomSymbol,allowDecimal,uomQty,primaryUomQty,deliverablePrimaryQty,deliverableQty' as const;

export type DeliverablePurchaseOrderItemOption = SelectedOption<
  DeliverablePurchaseOrderItemSelectFields,
  typeof ADDITIONAL_KEYS
>;

export type DeliverablePurchaseOrderItemSelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  DeliverablePurchaseOrderItemSelectFields,
  TKeys,
  DeliverablePurchaseOrderItemSelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  DeliverablePurchaseOrderItemSelectSort
> & {
  inboundDeliveryId: string;
};

// Suffixes the item name with the unit the line is ordered in
function transformLabel(label: string, option: DeliverablePurchaseOrderItemOption): string {
  const uomSymbol = option.additionals.uomSymbol.trim();
  return uomSymbol ? `${label} (${uomSymbol})` : label;
}

const DEFAULTS: SelectorDefaults<
  DeliverablePurchaseOrderItemSelectFields,
  typeof ADDITIONAL_KEYS,
  DeliverablePurchaseOrderItemSelectSource,
  DeliverablePurchaseOrderItemSelectSort
> = {
  fieldKeys: { valueKey: 'id', labelKey: 'name', descriptionKey: 'poNumber', additionalKeys: ADDITIONAL_KEYS },
  rendering: { transformLabel },
};

// The lines of the delivery's supplier's confirmed, not fully received purchase orders at its site with something left
// to deliver
export function DeliverablePurchaseOrderItemSelector<TKeys extends string = never, TClearable extends boolean = false>({
  inboundDeliveryId,
  fieldKeys,
  ...props
}: DeliverablePurchaseOrderItemSelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      DeliverablePurchaseOrderItemSelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      DeliverablePurchaseOrderItemSelectSource,
      TClearable,
      DeliverablePurchaseOrderItemSelectSort
    >
      label="Purchase Order Lines"
      placeholder="Select open purchase order lines"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/deliverable-purchase-order-items"
      params={{ inboundDeliveryId }}
    />
  );
}
