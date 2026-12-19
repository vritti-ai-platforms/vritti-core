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
  'UNPAID',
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

// Where an order came from: a checkout online, a walk-in, staff taking it for a customer, or another site's purchase
// order it supplies
export const ORDER_CHANNELS = ['ONLINE', 'WALK_IN', 'STAFF', 'PURCHASE_ORDER'] as const;

// What an order is: eaten in, taken away, delivered to a customer, or a B2B order supplying another of our sites
export const ORDER_TYPES = ['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'B2B'] as const;

// The order types staff take an order for: delivered, or picked up at the store
export const STAFF_ORDER_TYPES = ['DELIVERY', 'TAKEAWAY'] as const;
export type StaffOrderTypeValue = (typeof STAFF_ORDER_TYPES)[number];

// The payment statuses staff set by hand; the refund statuses follow the gateway's refunds
export const STAFF_PAYMENT_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'COD', 'COD_PAID'] as const;
export type StaffPaymentStatusValue = (typeof STAFF_PAYMENT_STATUSES)[number];

// How staff were paid for an order outside any gateway
export const ORDER_PAYMENT_METHODS = ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'OTHER'] as const;
export type OrderPaymentMethodValue = (typeof ORDER_PAYMENT_METHODS)[number];

export const UndoPackingStockModeValues = {
  KEEP: 'KEEP',
  MOVE: 'MOVE',
} as const;
export type UndoPackingStockMode = (typeof UndoPackingStockModeValues)[keyof typeof UndoPackingStockModeValues];

// Why staff cannot change an order's items or charges now
export const ORDER_EDIT_LOCKS = ['NOT_STAFF_ORDER', 'NOT_UNFULFILLED', 'ON_HOLD', 'STOCK_SET_ASIDE'] as const;
export type OrderEditLockValue = (typeof ORDER_EDIT_LOCKS)[number];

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
