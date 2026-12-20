import {
  type DeliveryShipmentStatus,
  type Order,
  type OrderStatus,
  OrderTypeValues,
  DeliveryShipmentStatusValues as Shipment,
  OrderStatusValues as Status,
} from '@/db/schema';

// Lists the order statuses each status moves to. Going out in full or in part is its deliveries' to decide; staff
// cancel, and take back what the customer returns
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [Status.UNFULFILLED]: [Status.FULFILLED, Status.PARTIALLY_FULFILLED, Status.CANCELLED_BEFORE_FULFILLMENT],
  [Status.FULFILLED]: [Status.RETURN_INITIATED, Status.CANCELLED_AFTER_FULFILLMENT],
  [Status.PARTIALLY_FULFILLED]: [Status.RETURN_INITIATED, Status.CANCELLED_AFTER_FULFILLMENT],
  [Status.RETURN_INITIATED]: [Status.RETURNED],
  [Status.CANCELLED_BEFORE_FULFILLMENT]: [],
  [Status.CANCELLED_AFTER_FULFILLMENT]: [],
  [Status.RETURNED]: [],
};

// The two ways an order is cancelled: before anything left the store, or after
export const CANCELLED_STATUSES: readonly OrderStatus[] = [
  Status.CANCELLED_BEFORE_FULFILLMENT,
  Status.CANCELLED_AFTER_FULFILLMENT,
];

// The statuses its deliveries set when they leave
export const HANDED_OVER_STATUSES: readonly OrderStatus[] = [Status.FULFILLED, Status.PARTIALLY_FULFILLED];

// What staff can do to an order. Packing and shipping are its deliveries'
export const OrderActionValues = {
  CANCEL: 'CANCEL' as const,
  START_RETURN: 'START_RETURN' as const,
  MARK_RETURNED: 'MARK_RETURNED' as const,
  HOLD: 'HOLD' as const,
  RELEASE_HOLD: 'RELEASE_HOLD' as const,
};
export type OrderAction = (typeof OrderActionValues)[keyof typeof OrderActionValues];

const STATUS_ACTIONS: Partial<Record<OrderStatus, OrderAction>> = {
  [Status.RETURN_INITIATED]: OrderActionValues.START_RETURN,
  [Status.RETURNED]: OrderActionValues.MARK_RETURNED,
  [Status.CANCELLED_BEFORE_FULFILLMENT]: OrderActionValues.CANCEL,
  [Status.CANCELLED_AFTER_FULFILLMENT]: OrderActionValues.CANCEL,
};

type FlowOrder = Pick<Order, 'type' | 'status' | 'onHold'>;

// What staff can do to the order now, given the shipment status of the delivery it went out on (none for one nobody
// ships, or that has not gone). An order another of our companies placed follows its purchase order alone. A paused
// order only takes the lift of its hold and a cancellation
export function orderActions(order: FlowOrder, shipmentStatus: DeliveryShipmentStatus | null): OrderAction[] {
  if (order.type === OrderTypeValues.B2B) return [];
  const actions = new Set<OrderAction>();
  for (const next of ORDER_STATUS_TRANSITIONS[order.status]) {
    const action = STATUS_ACTIONS[next];
    if (action && isOpenToStaff(next, shipmentStatus)) actions.add(action);
  }
  if (order.onHold) {
    return [
      OrderActionValues.RELEASE_HOLD,
      ...(actions.has(OrderActionValues.CANCEL) ? [OrderActionValues.CANCEL] : []),
    ];
  }
  if (order.status === Status.UNFULFILLED) actions.add(OrderActionValues.HOLD);
  return [...actions];
}

// On an order that went out by courier staff start a return, and receive it, only once the customer has the parcel;
// until then giving it up is a cancellation. One nobody ships takes either
export function isOpenToStaff(next: OrderStatus, shipmentStatus: DeliveryShipmentStatus | null): boolean {
  if (shipmentStatus === null) return true;
  if (next === Status.RETURN_INITIATED || next === Status.RETURNED) return shipmentStatus === Shipment.DELIVERED;
  if (next === Status.CANCELLED_AFTER_FULFILLMENT) return shipmentStatus !== Shipment.DELIVERED;
  return true;
}
