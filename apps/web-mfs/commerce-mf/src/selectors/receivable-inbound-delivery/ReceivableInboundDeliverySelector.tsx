import { formatDate } from '@vritti/quantum-ui/format';
import { Select, type SelectOption, type SelectProps } from '@vritti/quantum-ui/Select';
import type { DistributiveOmit } from '@vritti/quantum-ui/types/utility';
import { forwardRef } from 'react';
import type { ReceivableInboundDeliverySelectFields } from '@/schemas/inbound-deliveries';

// A receivable inbound delivery picker's option: the delivery's supplier, site and expected day
export type ReceivableInboundDeliveryOption = SelectOption<ReceivableInboundDeliverySelectFields>;

export type ReceivableInboundDeliverySelectorProps = DistributiveOmit<
  SelectProps<ReceivableInboundDeliverySelectFields>,
  'optionsEndpoint' | 'fieldKeys' | 'options'
>;

// The supplier, then the day the delivery is expected
function describeDelivery(supplierName: string, option: ReceivableInboundDeliveryOption): string {
  const expectedOn = `expected ${formatDate(option.additionals.expectedDeliveryDate).primary}`;
  return [supplierName, expectedOn].filter(Boolean).join(' · ');
}

// Pre-configured Select over the announced inbound deliveries still open, without a draft receipt and with something
// left to receive — the ones a goods receipt can be created from
export const ReceivableInboundDeliverySelector = forwardRef<HTMLButtonElement, ReceivableInboundDeliverySelectorProps>(
  (props, ref) => (
    <Select<ReceivableInboundDeliverySelectFields>
      ref={ref}
      label="Inbound Delivery"
      placeholder="Select inbound delivery"
      searchable
      optionsEndpoint="commerce-api/select-api/receivable-inbound-deliveries"
      fieldKeys={{ valueKey: 'id', labelKey: 'deliveryNumber', descriptionKey: 'displayName' }}
      transformDescription={describeDelivery}
      {...props}
    />
  ),
);
ReceivableInboundDeliverySelector.displayName = 'ReceivableInboundDeliverySelector';
