// The statuses an order carries, as commerce defines them
export const ORDER_STATUSES = [
  'UNFULFILLED',
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'CANCELLED_BEFORE_FULFILLMENT',
  'CANCELLED_AFTER_FULFILLMENT',
  'RETURN_INITIATED',
  'RETURNED',
] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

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

// Why staff cannot change an order's items or charges now
export const ORDER_EDIT_LOCKS = ['NOT_STAFF_ORDER', 'NOT_UNFULFILLED', 'ON_HOLD', 'STOCK_SET_ASIDE'] as const;
export type OrderEditLockValue = (typeof ORDER_EDIT_LOCKS)[number];

// What staff can do to an order; packing and shipping are its deliveries'. Commerce works out which it offers
export const ORDER_ACTIONS = ['CANCEL', 'START_RETURN', 'MARK_RETURNED', 'HOLD', 'RELEASE_HOLD'] as const;
