import { formatDate } from '@vritti/quantum-ui/format';
import {
  Select,
  type SelectedOption,
  type SelectorDefaults,
  type SelectorKeys,
  type SelectorProps,
  selectorProps,
} from '@vritti/quantum-ui/Select';
import type {
  ReceivableInboundDeliverySelectFields,
  ReceivableInboundDeliverySelectSort,
  ReceivableInboundDeliverySelectSource,
} from '@/schemas/inbound-deliveries';

const ADDITIONAL_KEYS = 'expectedDeliveryDate,siteId' as const;

export type ReceivableInboundDeliveryOption = SelectedOption<
  ReceivableInboundDeliverySelectFields,
  typeof ADDITIONAL_KEYS
>;

export type ReceivableInboundDeliverySelectorProps<
  TKeys extends string = never,
  TClearable extends boolean = false,
> = SelectorProps<
  ReceivableInboundDeliverySelectFields,
  TKeys,
  ReceivableInboundDeliverySelectSource,
  typeof ADDITIONAL_KEYS,
  TClearable,
  ReceivableInboundDeliverySelectSort
>;

// The supplier, then the day the delivery is expected
function describeDelivery(supplierName: string, option: ReceivableInboundDeliveryOption): string {
  const expectedOn = `expected ${formatDate(option.additionals.expectedDeliveryDate).primary}`;
  return [supplierName, expectedOn].filter(Boolean).join(' · ');
}

const DEFAULTS: SelectorDefaults<
  ReceivableInboundDeliverySelectFields,
  typeof ADDITIONAL_KEYS,
  ReceivableInboundDeliverySelectSource,
  ReceivableInboundDeliverySelectSort
> = {
  fieldKeys: {
    valueKey: 'id',
    labelKey: 'deliveryNumber',
    descriptionKey: 'displayName',
    additionalKeys: ADDITIONAL_KEYS,
  },
  rendering: { transformDescription: describeDelivery },
};

// A picker over the open announced inbound deliveries a goods receipt can still be created from
export function ReceivableInboundDeliverySelector<TKeys extends string = never, TClearable extends boolean = false>({
  fieldKeys,
  ...props
}: ReceivableInboundDeliverySelectorProps<TKeys, TClearable>) {
  return (
    <Select<
      ReceivableInboundDeliverySelectFields,
      SelectorKeys<TKeys, typeof ADDITIONAL_KEYS>,
      ReceivableInboundDeliverySelectSource,
      TClearable,
      ReceivableInboundDeliverySelectSort
    >
      label="Inbound Delivery"
      placeholder="Select inbound delivery"
      searchable
      {...selectorProps(DEFAULTS, fieldKeys)}
      {...props}
      optionsEndpoint="commerce-api/select-api/receivable-inbound-deliveries"
    />
  );
}
