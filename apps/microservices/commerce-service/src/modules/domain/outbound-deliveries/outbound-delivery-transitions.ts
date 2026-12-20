import {
  type DeliveryShipmentStatus,
  type OutboundDeliveryStatus,
  DeliveryShipmentStatusValues as Shipment,
  OutboundDeliveryStatusValues as Status,
} from '@/db/schema';

// Lists the statuses each delivery status moves to one step at a time, a step back only through OUTBOUND_DELIVERY_UNDO_STEPS.
// Cancelling is the order's or the PO's to do, never the delivery's own
export const OUTBOUND_DELIVERY_STATUS_TRANSITIONS: Record<OutboundDeliveryStatus, readonly OutboundDeliveryStatus[]> = {
  [Status.WAITING]: [Status.PACKING],
  [Status.PACKING]: [Status.WAITING, Status.SHIPPED],
  [Status.PACKED]: [Status.PACKING, Status.READY_FOR_PICKUP],
  [Status.READY_FOR_PICKUP]: [Status.PACKED, Status.SHIPPED],
  [Status.SHIPPED]: [],
  [Status.CANCELLED]: [],
};

export const OUTBOUND_DELIVERY_UNDO_STEPS: Partial<
  Record<
    OutboundDeliveryStatus,
    { to: OutboundDeliveryStatus; shipmentStatuses: readonly (DeliveryShipmentStatus | null)[] }
  >
> = {
  [Status.PACKING]: { to: Status.WAITING, shipmentStatuses: [null, Shipment.NOT_SHIPPED] },
  [Status.PACKED]: { to: Status.PACKING, shipmentStatuses: [Shipment.PICKUP_PENDING] },
};

// On a delivery a courier carries the goods issue is the courier's to report: it follows the shipment going IN_TRANSIT
export const COURIER_DRIVEN_STATUSES: readonly OutboundDeliveryStatus[] = [Status.SHIPPED];

// Lists the shipment statuses each status moves to one step at a time, a step back only through SHIPMENT_UNDO_STEPS
export const SHIPMENT_STATUS_TRANSITIONS: Record<DeliveryShipmentStatus, readonly DeliveryShipmentStatus[]> = {
  [Shipment.NOT_SHIPPED]: [Shipment.PICKUP_PENDING],
  [Shipment.PICKUP_PENDING]: [Shipment.NOT_SHIPPED, Shipment.IN_TRANSIT],
  [Shipment.IN_TRANSIT]: [Shipment.OUT_FOR_DELIVERY, Shipment.LOST],
  [Shipment.OUT_FOR_DELIVERY]: [Shipment.DELIVERED, Shipment.DELIVERY_FAILED, Shipment.LOST],
  [Shipment.DELIVERY_FAILED]: [Shipment.OUT_FOR_DELIVERY, Shipment.RETURNING, Shipment.LOST],
  [Shipment.RETURNING]: [Shipment.RETURNED, Shipment.LOST],
  [Shipment.DELIVERED]: [],
  [Shipment.RETURNED]: [],
  [Shipment.LOST]: [],
  [Shipment.CANCELLED]: [],
};

export const SHIPMENT_UNDO_STEPS: Partial<Record<DeliveryShipmentStatus, DeliveryShipmentStatus>> = {
  [Shipment.PICKUP_PENDING]: Shipment.NOT_SHIPPED,
};

// The shipment statuses a courier reports once it has the parcel. Until then the delivery's own flow sets the status:
// packing it makes it wait for pickup, and a booking called off leaves it waiting for another courier
export const COURIER_REPORTED_STATUSES: readonly DeliveryShipmentStatus[] = [
  Shipment.IN_TRANSIT,
  Shipment.OUT_FOR_DELIVERY,
  Shipment.DELIVERED,
  Shipment.DELIVERY_FAILED,
  Shipment.RETURNING,
  Shipment.RETURNED,
  Shipment.LOST,
];

export const COURIER_STATUS_MOVES: Partial<Record<DeliveryShipmentStatus, readonly DeliveryShipmentStatus[]>> = {
  [Shipment.PICKUP_PENDING]: [
    Shipment.IN_TRANSIT,
    Shipment.OUT_FOR_DELIVERY,
    Shipment.DELIVERED,
    Shipment.DELIVERY_FAILED,
    Shipment.RETURNING,
    Shipment.RETURNED,
    Shipment.LOST,
  ],
  [Shipment.IN_TRANSIT]: [
    Shipment.OUT_FOR_DELIVERY,
    Shipment.DELIVERED,
    Shipment.DELIVERY_FAILED,
    Shipment.RETURNING,
    Shipment.RETURNED,
    Shipment.LOST,
  ],
  [Shipment.OUT_FOR_DELIVERY]: [
    Shipment.DELIVERED,
    Shipment.DELIVERY_FAILED,
    Shipment.RETURNING,
    Shipment.RETURNED,
    Shipment.LOST,
  ],
  [Shipment.DELIVERY_FAILED]: [
    Shipment.IN_TRANSIT,
    Shipment.OUT_FOR_DELIVERY,
    Shipment.DELIVERED,
    Shipment.RETURNING,
    Shipment.RETURNED,
    Shipment.LOST,
  ],
  [Shipment.RETURNING]: [Shipment.RETURNED, Shipment.LOST],
};

// Names the delivery status a shipment needs before it moves to a shipment status, as packing comes before pickup
export const SHIPMENT_REQUIRES_DELIVERY: Partial<Record<DeliveryShipmentStatus, OutboundDeliveryStatus>> = {
  [Shipment.PICKUP_PENDING]: Status.PACKING,
};

// What a shipment status does to the delivery: the delivery moves to `to` when it stands at one of `from`, and is left
// alone otherwise. Once the courier has the parcel the delivery stays shipped — a delivery, a failed one, a parcel
// coming back and a lost one are all told by the shipment status alone
export const SHIPMENT_DELIVERY_EFFECT: Partial<
  Record<DeliveryShipmentStatus, { to: OutboundDeliveryStatus; from: readonly OutboundDeliveryStatus[] }>
> = {
  [Shipment.PICKUP_PENDING]: { to: Status.PACKED, from: [Status.PACKING] },
  [Shipment.IN_TRANSIT]: {
    to: Status.SHIPPED,
    from: [Status.WAITING, Status.PACKING, Status.PACKED, Status.READY_FOR_PICKUP],
  },
};

// A delivery can be paused only while it still waits or is being packed
export const HOLDABLE_OUTBOUND_DELIVERY_STATUSES: readonly OutboundDeliveryStatus[] = [Status.WAITING, Status.PACKING];
