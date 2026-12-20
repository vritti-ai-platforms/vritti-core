import { Badge } from '@vritti/quantum-ui/Badge';
import { OUTBOUND_DELIVERY_SHIPMENT_STATUS } from '@/components/outbound-deliveries/outbound-delivery-labels';
import type { OrderData } from '@/schemas/orders';
import { ORDER_MONEY_STATUS, ORDER_STATUS } from './order-labels';

type OrderBadgeKind = 'status' | 'delivery' | 'payment';

interface OrderStatusBadgesProps {
  order: OrderData;
  // Which of the order's statuses to show; all three when left out
  show?: OrderBadgeKind[];
}

// The order's statuses as badges: where it stands with the seller, with the courier, and with its money
export const OrderStatusBadges = ({ order, show = ['status', 'delivery', 'payment'] }: OrderStatusBadgesProps) => {
  const status = ORDER_STATUS[order.status];
  const delivery = order.shipmentStatus ? OUTBOUND_DELIVERY_SHIPMENT_STATUS[order.shipmentStatus] : null;
  const payment = order.paymentStatus ? ORDER_MONEY_STATUS[order.paymentStatus] : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {show.includes('status') && (
        <>
          <Badge variant={status.variant}>{status.label}</Badge>
          {order.onHold && <Badge variant="warning">On hold</Badge>}
          {/* Paid after it was cancelled: staff check with the shopper before preparing it */}
          {order.needsReview && <Badge variant="warning">Review</Badge>}
        </>
      )}
      {show.includes('delivery') && delivery && <Badge variant={delivery.variant}>{delivery.label}</Badge>}
      {show.includes('payment') && payment && <Badge variant={payment.variant}>{payment.label}</Badge>}
    </div>
  );
};
