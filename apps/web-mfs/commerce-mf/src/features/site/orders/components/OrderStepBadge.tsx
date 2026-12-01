import { Badge } from '@vritti/quantum-ui/Badge';
import type { OrderData } from '@/schemas/orders';
import { ORDER_STATUS } from './order-labels';

// The status the order stands on, with what stopped it beside it: on hold, or waiting for a review
export const OrderStepBadge = ({ order }: { order: Pick<OrderData, 'status' | 'onHold' | 'needsReview'> }) => {
  const status = ORDER_STATUS[order.status];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={status.variant} className={status.className}>
        {status.label}
      </Badge>
      {order.onHold && (
        <Badge variant="secondary" className="bg-warning/15 text-warning">
          On hold
        </Badge>
      )}
      {/* Paid after it was cancelled: staff check with the shopper before preparing it */}
      {order.needsReview && (
        <Badge variant="secondary" className="bg-warning/15 text-warning">
          Review
        </Badge>
      )}
    </div>
  );
};
