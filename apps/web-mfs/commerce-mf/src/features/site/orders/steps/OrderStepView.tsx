import { useMeasuredHeight } from '@vritti/quantum-ui/hooks';
import type { OrderDetail, OrderStatus } from '@/schemas/orders';
import { OrderStepActions } from '../components/OrderStepActions';
import { orderStatusStep } from '../components/order-flow';
import { CreateShipmentStep } from './CreateShipmentStep';
import { FulfilledStep } from './FulfilledStep';
import { PackingStep } from './PackingStep';
import { ReadyForPickupStep } from './ReadyForPickupStep';
import { UnfulfilledStep } from './UnfulfilledStep';

interface OrderStepViewProps {
  order: OrderDetail;
  // The status looked at on the bar: the one the order is on, or one behind it
  viewed: OrderStatus;
}

// Shows the view of the status looked at, with its actions disabled unless the order is on that status
export const OrderStepView = ({ order, viewed }: OrderStepViewProps) => {
  const isCurrent = viewed === orderStatusStep(order);
  // Fills the window at least on the courier and tracking steps, so what sits under them stays out of view while they load
  const fill = useMeasuredHeight<HTMLDivElement>({ enabled: viewed === 'SHIPMENT_PENDING' || viewed === 'FULFILLED' });

  if (viewed === 'UNFULFILLED') {
    return (
      <UnfulfilledStep
        order={order}
        actions={
          <OrderStepActions
            order={order}
            only={['START_PACKING']}
            disabled={!isCurrent}
            blocked={order.items.length === 0 ? { START_PACKING: 'Add an item before packing the order.' } : undefined}
          />
        }
      />
    );
  }
  if (viewed === 'PACKING_IN_PROGRESS') {
    return (
      <PackingStep
        order={order}
        editable={isCurrent}
        actions={
          <OrderStepActions order={order} only={['MARK_PACKED', 'HAND_OVER', 'UNDO_PICK_LIST']} disabled={!isCurrent} />
        }
      />
    );
  }
  if (viewed === 'SHIPMENT_PENDING') {
    return (
      <div ref={fill.ref} style={{ minHeight: fill.height }} className="flex flex-col gap-4">
        <OrderStepActions order={order} only={['UNDO_PACKING']} disabled={!isCurrent} />
        <CreateShipmentStep order={order} readOnly={!isCurrent} />
      </div>
    );
  }
  if (viewed === 'READY_FOR_PICKUP') return <ReadyForPickupStep order={order} readOnly={!isCurrent} />;
  if (viewed === 'FULFILLED') {
    return (
      <div ref={fill.ref} style={{ height: fill.height }}>
        <FulfilledStep order={order} />
      </div>
    );
  }
  return <div />;
};
