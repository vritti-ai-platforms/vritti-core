import type { OrderDetail, OrderStatus } from '@/schemas/orders';
import { OrderStepActions } from '../components/OrderStepActions';
import { orderStatusStep } from '../components/order-flow';
import { OrderCourier } from './OrderCourier';
import { OrderItems } from './OrderItems';
import { OrderPacking } from './OrderPacking';
import { OrderReadyForPickup } from './OrderReadyForPickup';

interface OrderStepViewProps {
  order: OrderDetail;
  // The status looked at on the bar: the one the order is on, or one behind it
  viewed: OrderStatus;
}

// The view of the status looked at. Unfulfilled lists what was ordered, Packing in progress packs it into packages,
// Shipment pending the couriers to book, Ready for pickup the booked shipment with what was packed; the other statuses
// have no view yet. A view's actions can be pressed only on the status the order is on; elsewhere they show disabled
export const OrderStepView = ({ order, viewed }: OrderStepViewProps) => {
  const isCurrent = viewed === orderStatusStep(order);

  if (viewed === 'UNFULFILLED') {
    return (
      <OrderItems
        order={order}
        actions={<OrderStepActions order={order} only={['START_PACKING']} disabled={!isCurrent} />}
      />
    );
  }
  if (viewed === 'PACKING_IN_PROGRESS') {
    return (
      <OrderPacking
        order={order}
        editable={isCurrent}
        actions={<OrderStepActions order={order} only={['MARK_PACKED', 'HAND_OVER']} disabled={!isCurrent} />}
      />
    );
  }
  if (viewed === 'SHIPMENT_PENDING') return <OrderCourier order={order} readOnly={!isCurrent} />;
  if (viewed === 'READY_FOR_PICKUP') return <OrderReadyForPickup order={order} readOnly={!isCurrent} />;
  return <div />;
};
