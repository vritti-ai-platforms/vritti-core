import {
  OrderShipmentStatusValues as Delivery,
  type Order,
  type OrderShipmentStatus,
  type OrderStatus,
  OrderTypeValues,
  OrderStatusValues as Status,
} from '@/db/schema';
import {
  COURIER_DRIVEN_STATUSES,
  HOLDABLE_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  ORDER_UNDO_STEPS,
  SHIPMENT_REQUIRES_ORDER,
  SHIPMENT_STATUS_TRANSITIONS,
} from './order-transitions';

// Where an order stands on its way to the customer, read from its order status and its shipment status together
export const OrderStepValues = {
  PLACED: 'PLACED' as const,
  PACKING: 'PACKING' as const,
  READY_FOR_PICKUP: 'READY_FOR_PICKUP' as const,
  IN_TRANSIT: 'IN_TRANSIT' as const,
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY' as const,
  // An order nobody ships, given to the customer
  HANDED_OVER: 'HANDED_OVER' as const,
  DELIVERED: 'DELIVERED' as const,
  RETURNING: 'RETURNING' as const,
  RETURNED: 'RETURNED' as const,
};
export type OrderStep = (typeof OrderStepValues)[keyof typeof OrderStepValues];

// What staff can do to an order. Each moves the order status, the shipment status, or the hold
export const OrderActionValues = {
  START_PACKING: 'START_PACKING' as const,
  UNDO_PICK_LIST: 'UNDO_PICK_LIST' as const,
  MARK_PACKED: 'MARK_PACKED' as const,
  UNDO_PACKING: 'UNDO_PACKING' as const,
  HAND_OVER: 'HAND_OVER' as const,
  SEND_OUT_FOR_DELIVERY: 'SEND_OUT_FOR_DELIVERY' as const,
  MARK_DELIVERED: 'MARK_DELIVERED' as const,
  MARK_DELIVERY_FAILED: 'MARK_DELIVERY_FAILED' as const,
  RETURN_TO_ORIGIN: 'RETURN_TO_ORIGIN' as const,
  MARK_RETURN_RECEIVED: 'MARK_RETURN_RECEIVED' as const,
  MARK_LOST: 'MARK_LOST' as const,
  START_RETURN: 'START_RETURN' as const,
  MARK_RETURNED: 'MARK_RETURNED' as const,
  CANCEL: 'CANCEL' as const,
  HOLD: 'HOLD' as const,
  RELEASE_HOLD: 'RELEASE_HOLD' as const,
};
export type OrderAction = (typeof OrderActionValues)[keyof typeof OrderActionValues];
export type OrderUndoAction = typeof OrderActionValues.UNDO_PICK_LIST | typeof OrderActionValues.UNDO_PACKING;

type FlowOrder = Pick<Order, 'type' | 'status' | 'shipmentStatus' | 'onHold'>;

const Action = OrderActionValues;

// The shipment status each shipment action moves to
const SHIPMENT_ACTIONS: Partial<Record<OrderShipmentStatus, OrderAction>> = {
  [Delivery.PICKUP_PENDING]: Action.MARK_PACKED,
  [Delivery.IN_TRANSIT]: Action.HAND_OVER,
  [Delivery.OUT_FOR_DELIVERY]: Action.SEND_OUT_FOR_DELIVERY,
  [Delivery.DELIVERED]: Action.MARK_DELIVERED,
  [Delivery.DELIVERY_FAILED]: Action.MARK_DELIVERY_FAILED,
  [Delivery.RETURNING]: Action.RETURN_TO_ORIGIN,
  [Delivery.RETURNED]: Action.MARK_RETURN_RECEIVED,
  [Delivery.LOST]: Action.MARK_LOST,
};

// The order status each order action moves to. Cancelling is offered once, as an order action
const STATUS_ACTIONS: Partial<Record<OrderStatus, OrderAction>> = {
  [Status.PACKING_IN_PROGRESS]: Action.START_PACKING,
  [Status.FULFILLED]: Action.HAND_OVER,
  [Status.RETURN_INITIATED]: Action.START_RETURN,
  [Status.RETURNED]: Action.MARK_RETURNED,
  [Status.CANCELLED_BEFORE_FULFILLMENT]: Action.CANCEL,
  [Status.CANCELLED_AFTER_FULFILLMENT]: Action.CANCEL,
};

const UNDO_ACTIONS: Partial<Record<OrderStatus, OrderUndoAction>> = {
  [Status.PACKING_IN_PROGRESS]: Action.UNDO_PICK_LIST,
  [Status.SHIPMENT_PENDING]: Action.UNDO_PACKING,
};

// The step the order stands on. An order cancelled before anything left the store reads as placed: where it was
// cancelled is not kept. One cancelled after stays on the step its shipment reached
export function orderStep({ status, shipmentStatus }: FlowOrder): OrderStep {
  switch (status) {
    case Status.RETURNED:
      return OrderStepValues.RETURNED;
    case Status.RETURN_INITIATED:
      return OrderStepValues.RETURNING;
    case Status.FULFILLED:
    case Status.PARTIALLY_FULFILLED:
    case Status.CANCELLED_AFTER_FULFILLMENT:
      return shipmentStatus ? shippedStep(shipmentStatus) : OrderStepValues.HANDED_OVER;
    case Status.SHIPMENT_PENDING:
    case Status.READY_FOR_PICKUP:
      return OrderStepValues.READY_FOR_PICKUP;
    case Status.PACKING_IN_PROGRESS:
      return shipmentStatus === Delivery.PICKUP_PENDING ? OrderStepValues.READY_FOR_PICKUP : OrderStepValues.PACKING;
    default:
      return OrderStepValues.PLACED;
  }
}

// The step of an order its courier has: the order stays fulfilled, so the shipment alone says how far it got. A
// lost shipment was last known with its courier
function shippedStep(shipmentStatus: OrderShipmentStatus): OrderStep {
  switch (shipmentStatus) {
    case Delivery.DELIVERED:
      return OrderStepValues.DELIVERED;
    case Delivery.RETURNED:
      return OrderStepValues.RETURNED;
    case Delivery.RETURNING:
      return OrderStepValues.RETURNING;
    case Delivery.IN_TRANSIT:
    case Delivery.LOST:
      return OrderStepValues.IN_TRANSIT;
    default:
      return OrderStepValues.OUT_FOR_DELIVERY;
  }
}

// Shipment statuses staff cannot set by hand. A shipped order leaves the store when its courier reports the pickup;
// handing it over by hand is own delivery, which waits for the riders module — except a B2B order, which our own
// vehicle may take to the other site
const COURIER_REPORTED_SHIPMENT: readonly OrderShipmentStatus[] = [Delivery.IN_TRANSIT];

// What staff can do to the order now, read from the same rules its status changes are checked against. A paused
// order only takes the lift of its hold and a cancellation
export function orderActions(order: FlowOrder): OrderAction[] {
  const { type, status, shipmentStatus, onHold } = order;
  const actions = new Set<OrderAction>();

  if (shipmentStatus) {
    for (const next of SHIPMENT_STATUS_TRANSITIONS[shipmentStatus]) {
      if (COURIER_REPORTED_SHIPMENT.includes(next) && type !== OrderTypeValues.B2B) continue;
      const action = SHIPMENT_ACTIONS[next];
      const required = SHIPMENT_REQUIRES_ORDER[next];
      if (action && (!required || required === status)) actions.add(action);
    }
  }
  const undo = ORDER_UNDO_STEPS[status];
  for (const next of ORDER_STATUS_TRANSITIONS[status]) {
    // Offers a step back as its undo, and only while the shipment stands where that undo starts
    if (undo?.to === next) {
      const undoAction = UNDO_ACTIONS[status];
      if (undoAction && undo.shipmentStatuses.includes(shipmentStatus)) actions.add(undoAction);
      continue;
    }
    const action = STATUS_ACTIONS[next];
    if (!action || (shipmentStatus && COURIER_DRIVEN_STATUSES.includes(next))) continue;
    if (shipmentStatus && !isOpenToStaff(next, shipmentStatus)) continue;
    actions.add(action);
  }

  if (onHold) return [Action.RELEASE_HOLD, ...(actions.has(Action.CANCEL) ? [Action.CANCEL] : [])];
  if (HOLDABLE_STATUSES.includes(status)) actions.add(Action.HOLD);
  return [...actions];
}

// On a shipped order staff start a return, and receive it, only once the customer has the parcel. Until then the
// order can still be cancelled; after that giving it up is a return
export function isOpenToStaff(next: OrderStatus, shipmentStatus: OrderShipmentStatus): boolean {
  if (next === Status.RETURN_INITIATED || next === Status.RETURNED) return shipmentStatus === Delivery.DELIVERED;
  if (next === Status.CANCELLED_AFTER_FULFILLMENT) return shipmentStatus !== Delivery.DELIVERED;
  return true;
}
