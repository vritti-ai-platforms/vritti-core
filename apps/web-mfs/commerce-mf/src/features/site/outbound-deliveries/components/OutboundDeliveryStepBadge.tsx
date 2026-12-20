import { Badge } from '@vritti/quantum-ui/Badge';
import { OUTBOUND_DELIVERY_STATUS } from '@/components/outbound-deliveries/outbound-delivery-labels';
import type { OutboundDeliveryData } from '@/schemas/outbound-deliveries';

// The status the delivery stands on, with a hold beside it
export const OutboundDeliveryStepBadge = ({
  delivery,
}: {
  delivery: Pick<OutboundDeliveryData, 'status' | 'onHold'>;
}) => {
  const status = OUTBOUND_DELIVERY_STATUS[delivery.status];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={status.variant}>{status.label}</Badge>
      {delivery.onHold && <Badge variant="warning">On hold</Badge>}
    </div>
  );
};
