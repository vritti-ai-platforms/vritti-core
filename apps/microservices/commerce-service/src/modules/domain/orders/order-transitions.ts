import {
  OrderShipmentStatusValues as Delivery,
  type OrderShipmentStatus,
  type OrderStatus,
  OrderStatusValues as Status,
} from '@/db/schema';

// The order statuses staff may move an order to by hand, from each status — one step at a time. PARTIALLY_FULFILLED
// comes only from a hand-over that leaves items behind, so no status leads to it here. SHIPMENT_PENDING comes from
// the shipment being marked packed. Nothing leads into READY_FOR_PICKUP yet
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  [Status.UNFULFILLED]: [Status.PACKING_IN_PROGRESS, Status.CANCELLED_BEFORE_FULFILLMENT],
  [Status.PACKING_IN_PROGRESS]: [Status.FULFILLED, Status.CANCELLED_BEFORE_FULFILLMENT],
  [Status.SHIPMENT_PENDING]: [Status.READY_FOR_PICKUP, Status.CANCELLED_BEFORE_FULFILLMENT],
  [Status.READY_FOR_PICKUP]: [Status.SHIPMENT_PENDING, Status.FULFILLED, Status.CANCELLED_BEFORE_FULFILLMENT],
  [Status.FULFILLED]: [Status.RETURN_INITIATED, Status.CANCELLED_AFTER_FULFILLMENT],
  [Status.PARTIALLY_FULFILLED]: [Status.RETURN_INITIATED, Status.CANCELLED_AFTER_FULFILLMENT],
  [Status.RETURN_INITIATED]: [Status.RETURNED],
  [Status.CANCELLED_BEFORE_FULFILLMENT]: [],
  [Status.CANCELLED_AFTER_FULFILLMENT]: [],
  [Status.RETURNED]: [],
};

// The statuses an order still being prepared can stand on: nothing has left the store
export const BEFORE_FULFILLMENT_STATUSES: readonly OrderStatus[] = [
  Status.UNFULFILLED,
  Status.PACKING_IN_PROGRESS,
  Status.SHIPMENT_PENDING,
  Status.READY_FOR_PICKUP,
];

// The two ways an order is cancelled: before anything left the store, or after
export const CANCELLED_STATUSES: readonly OrderStatus[] = [
  Status.CANCELLED_BEFORE_FULFILLMENT,
  Status.CANCELLED_AFTER_FULFILLMENT,
];

// On an order that is shipped the hand-over is the courier's to report: it follows the shipment going IN_TRANSIT
export const COURIER_DRIVEN_STATUSES: readonly OrderStatus[] = [Status.FULFILLED];

// An order can be paused only while it still waits or is being packed
export const HOLDABLE_STATUSES: readonly OrderStatus[] = [Status.UNFULFILLED, Status.PACKING_IN_PROGRESS];

// The shipment statuses staff may move a shipment to, from each status — one step at a time, none skipped.
// PICKUP_PENDING says the order is packed and waits for its courier; IN_TRANSIT says the courier has it
export const SHIPMENT_STATUS_TRANSITIONS: Record<OrderShipmentStatus, readonly OrderShipmentStatus[]> = {
  [Delivery.NOT_SHIPPED]: [Delivery.PICKUP_PENDING, Delivery.CANCELLED],
  [Delivery.PICKUP_PENDING]: [Delivery.IN_TRANSIT, Delivery.CANCELLED],
  [Delivery.IN_TRANSIT]: [Delivery.OUT_FOR_DELIVERY, Delivery.LOST],
  [Delivery.OUT_FOR_DELIVERY]: [Delivery.DELIVERED, Delivery.DELIVERY_FAILED, Delivery.LOST],
  [Delivery.DELIVERY_FAILED]: [Delivery.OUT_FOR_DELIVERY, Delivery.RETURNING, Delivery.LOST],
  [Delivery.RETURNING]: [Delivery.RETURNED, Delivery.LOST],
  [Delivery.DELIVERED]: [],
  [Delivery.RETURNED]: [],
  [Delivery.LOST]: [],
  [Delivery.CANCELLED]: [],
};

// The shipment statuses a courier reports once it has the parcel. Until then the order's own flow sets the status:
// packing it makes it wait for pickup, and a booking called off leaves it waiting for another courier
export const COURIER_REPORTED_STATUSES: readonly OrderShipmentStatus[] = [
  Delivery.IN_TRANSIT,
  Delivery.OUT_FOR_DELIVERY,
  Delivery.DELIVERED,
  Delivery.DELIVERY_FAILED,
  Delivery.RETURNING,
  Delivery.RETURNED,
  Delivery.LOST,
];

// The order status a shipment must stand on before it can move to a shipment status: it is packed before it waits
// for its courier
export const SHIPMENT_REQUIRES_ORDER: Partial<Record<OrderShipmentStatus, OrderStatus>> = {
  [Delivery.PICKUP_PENDING]: Status.PACKING_IN_PROGRESS,
};

// What a shipment status does to the order: the order moves to `to` when it stands at one of `from`, and is left
// alone otherwise. Once the courier has the parcel the order stays fulfilled — a delivery, a failed one, a parcel
// coming back and a lost one are all told by the shipment status alone
export const SHIPMENT_ORDER_EFFECT: Partial<
  Record<OrderShipmentStatus, { to: OrderStatus; from: readonly OrderStatus[] }>
> = {
  [Delivery.PICKUP_PENDING]: { to: Status.SHIPMENT_PENDING, from: [Status.PACKING_IN_PROGRESS] },
  [Delivery.IN_TRANSIT]: { to: Status.FULFILLED, from: BEFORE_FULFILLMENT_STATUSES },
  [Delivery.CANCELLED]: { to: Status.CANCELLED_BEFORE_FULFILLMENT, from: BEFORE_FULFILLMENT_STATUSES },
};
