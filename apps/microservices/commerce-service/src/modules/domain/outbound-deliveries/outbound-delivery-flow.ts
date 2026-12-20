import {
  type DeliveryShipmentStatus,
  type OutboundDelivery,
  OutboundDeliveryKindValues,
  DeliveryShipmentStatusValues as Shipment,
  OutboundDeliveryStatusValues as Status,
} from '@/db/schema';
import {
  COURIER_DRIVEN_STATUSES,
  OUTBOUND_DELIVERY_STATUS_TRANSITIONS,
  OUTBOUND_DELIVERY_UNDO_STEPS,
  SHIPMENT_REQUIRES_DELIVERY,
  SHIPMENT_STATUS_TRANSITIONS,
} from './outbound-delivery-transitions';

// Where a delivery stands on its way to whoever receives it, read from its status and its shipment status together
export const OutboundDeliveryStepValues = {
  WAITING: 'WAITING' as const,
  PACKING: 'PACKING' as const,
  READY_FOR_PICKUP: 'READY_FOR_PICKUP' as const,
  IN_TRANSIT: 'IN_TRANSIT' as const,
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY' as const,
  // A delivery nobody ships, given to the customer at the counter
  HANDED_OVER: 'HANDED_OVER' as const,
  DELIVERED: 'DELIVERED' as const,
  RETURNING: 'RETURNING' as const,
  RETURNED: 'RETURNED' as const,
  CANCELLED: 'CANCELLED' as const,
};
export type OutboundDeliveryStep = (typeof OutboundDeliveryStepValues)[keyof typeof OutboundDeliveryStepValues];

// What staff can do to a delivery. Each moves its status or its shipment status
export const OutboundDeliveryActionValues = {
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
};
export type OutboundDeliveryAction = (typeof OutboundDeliveryActionValues)[keyof typeof OutboundDeliveryActionValues];
export type OutboundDeliveryUndoAction =
  | typeof OutboundDeliveryActionValues.UNDO_PICK_LIST
  | typeof OutboundDeliveryActionValues.UNDO_PACKING;

type FlowOutboundDelivery = Pick<OutboundDelivery, 'kind' | 'status' | 'shipmentStatus' | 'onHold'>;

const Action = OutboundDeliveryActionValues;

// The shipment status each shipment action moves to
const SHIPMENT_ACTIONS: Partial<Record<DeliveryShipmentStatus, OutboundDeliveryAction>> = {
  [Shipment.PICKUP_PENDING]: Action.MARK_PACKED,
  [Shipment.IN_TRANSIT]: Action.HAND_OVER,
  [Shipment.OUT_FOR_DELIVERY]: Action.SEND_OUT_FOR_DELIVERY,
  [Shipment.DELIVERED]: Action.MARK_DELIVERED,
  [Shipment.DELIVERY_FAILED]: Action.MARK_DELIVERY_FAILED,
  [Shipment.RETURNING]: Action.RETURN_TO_ORIGIN,
  [Shipment.RETURNED]: Action.MARK_RETURN_RECEIVED,
  [Shipment.LOST]: Action.MARK_LOST,
};

// The status each status action moves to
const STATUS_ACTIONS: Partial<Record<OutboundDelivery['status'], OutboundDeliveryAction>> = {
  [Status.PACKING]: Action.START_PACKING,
  [Status.SHIPPED]: Action.HAND_OVER,
};

const UNDO_ACTIONS: Partial<Record<OutboundDelivery['status'], OutboundDeliveryUndoAction>> = {
  [Status.PACKING]: Action.UNDO_PICK_LIST,
  [Status.PACKED]: Action.UNDO_PACKING,
};

// The step the delivery stands on. One that left with a courier stays shipped, so its shipment alone says how far it got
export function deliveryStep({
  status,
  shipmentStatus,
}: Pick<FlowOutboundDelivery, 'status' | 'shipmentStatus'>): OutboundDeliveryStep {
  switch (status) {
    case Status.CANCELLED:
      return OutboundDeliveryStepValues.CANCELLED;
    case Status.SHIPPED:
      return shipmentStatus ? shippedStep(shipmentStatus) : OutboundDeliveryStepValues.HANDED_OVER;
    case Status.PACKED:
    case Status.READY_FOR_PICKUP:
      return OutboundDeliveryStepValues.READY_FOR_PICKUP;
    case Status.PACKING:
      return shipmentStatus === Shipment.PICKUP_PENDING
        ? OutboundDeliveryStepValues.READY_FOR_PICKUP
        : OutboundDeliveryStepValues.PACKING;
    default:
      return OutboundDeliveryStepValues.WAITING;
  }
}

// The step of a delivery its courier has. A lost shipment was last known with its courier
function shippedStep(shipmentStatus: DeliveryShipmentStatus): OutboundDeliveryStep {
  switch (shipmentStatus) {
    case Shipment.DELIVERED:
      return OutboundDeliveryStepValues.DELIVERED;
    case Shipment.RETURNED:
      return OutboundDeliveryStepValues.RETURNED;
    case Shipment.RETURNING:
      return OutboundDeliveryStepValues.RETURNING;
    case Shipment.IN_TRANSIT:
    case Shipment.LOST:
      return OutboundDeliveryStepValues.IN_TRANSIT;
    default:
      return OutboundDeliveryStepValues.OUT_FOR_DELIVERY;
  }
}

// Shipment statuses staff cannot set by hand. A sale shipped by courier leaves the store when its courier reports the
// pickup; handing it over by hand is own delivery, which waits for the riders module — except stock to another of our
// sites, which our own vehicle may take
const COURIER_REPORTED_SHIPMENT: readonly DeliveryShipmentStatus[] = [Shipment.IN_TRANSIT];

// What staff can do to the delivery now, read from the same rules its status changes are checked against. A paused
// delivery takes nothing until its order's hold is lifted
export function deliveryActions(delivery: FlowOutboundDelivery): OutboundDeliveryAction[] {
  const { kind, status, shipmentStatus, onHold } = delivery;
  if (onHold) return [];
  const actions = new Set<OutboundDeliveryAction>();

  if (shipmentStatus) {
    for (const next of SHIPMENT_STATUS_TRANSITIONS[shipmentStatus]) {
      if (COURIER_REPORTED_SHIPMENT.includes(next) && kind === OutboundDeliveryKindValues.SALE) continue;
      const action = SHIPMENT_ACTIONS[next];
      const required = SHIPMENT_REQUIRES_DELIVERY[next];
      if (action && (!required || required === status)) actions.add(action);
    }
  }
  const undo = OUTBOUND_DELIVERY_UNDO_STEPS[status];
  for (const next of OUTBOUND_DELIVERY_STATUS_TRANSITIONS[status]) {
    // Offers a step back as its undo, and only while the shipment stands where that undo starts
    if (undo?.to === next) {
      const undoAction = UNDO_ACTIONS[status];
      if (undoAction && undo.shipmentStatuses.includes(shipmentStatus)) actions.add(undoAction);
      continue;
    }
    const action = STATUS_ACTIONS[next];
    if (!action || (shipmentStatus && COURIER_DRIVEN_STATUSES.includes(next))) continue;
    actions.add(action);
  }
  return [...actions];
}
