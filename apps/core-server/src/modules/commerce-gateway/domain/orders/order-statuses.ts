// The statuses an order carries, as commerce defines them
export const ORDER_STATUSES = [
  'UNFULFILLED',
  'PACKING_IN_PROGRESS',
  'SHIPMENT_PENDING',
  'READY_FOR_PICKUP',
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'CANCELLED_BEFORE_FULFILLMENT',
  'CANCELLED_AFTER_FULFILLMENT',
  'RETURN_INITIATED',
  'RETURNED',
] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const ORDER_SHIPMENT_STATUSES = [
  'NOT_SHIPPED',
  'PICKUP_PENDING',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNING',
  'RETURNED',
  'LOST',
  'CANCELLED',
] as const;
export type OrderShipmentStatusValue = (typeof ORDER_SHIPMENT_STATUSES)[number];

export const ORDER_PAYMENT_STATUSES = [
  'PAID',
  'PARTIALLY_PAID',
  'COD',
  'COD_PAID',
  'REFUND_INITIATED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'REFUND_FAILED',
] as const;
export type OrderPaymentStatusValue = (typeof ORDER_PAYMENT_STATUSES)[number];

// Where an order stands on its way to the customer, read from its order and shipment status together
export const ORDER_STEPS = [
  'PLACED',
  'PACKING',
  'READY_FOR_PICKUP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'HANDED_OVER',
  'DELIVERED',
  'RETURNING',
  'RETURNED',
] as const;

// What staff can do to an order; commerce works out which of them an order offers
export const ORDER_ACTIONS = [
  'START_PACKING',
  'MARK_PACKED',
  'HAND_OVER',
  'SEND_OUT_FOR_DELIVERY',
  'MARK_DELIVERED',
  'MARK_DELIVERY_FAILED',
  'RETURN_TO_ORIGIN',
  'MARK_RETURN_RECEIVED',
  'MARK_LOST',
  'START_RETURN',
  'MARK_RETURNED',
  'CANCEL',
  'HOLD',
  'RELEASE_HOLD',
] as const;
