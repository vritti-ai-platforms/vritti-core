import type {
  OrderChannel,
  OrderMoneyStatus,
  OrderShipmentStatus,
  OrderStatus,
  OrderStep,
  OrderType,
} from '@/schemas/orders';

type BadgeConfig = { label: string; variant: 'secondary' | 'outline' | 'destructive' | 'warning' | 'success' };

export const ORDER_STATUS: Record<OrderStatus, BadgeConfig> = {
  UNFULFILLED: { label: 'Unfulfilled', variant: 'outline' },
  PACKING_IN_PROGRESS: { label: 'Packing', variant: 'warning' },
  SHIPMENT_PENDING: { label: 'Create Shipment', variant: 'warning' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', variant: 'warning' },
  FULFILLED: { label: 'Fulfilled', variant: 'success' },
  PARTIALLY_FULFILLED: { label: 'Partially fulfilled', variant: 'warning' },
  CANCELLED_BEFORE_FULFILLMENT: { label: 'Cancelled before fulfillment', variant: 'destructive' },
  CANCELLED_AFTER_FULFILLMENT: { label: 'Cancelled after fulfillment', variant: 'destructive' },
  RETURN_INITIATED: { label: 'Return initiated', variant: 'warning' },
  RETURNED: { label: 'Returned', variant: 'secondary' },
};

export const ORDER_SHIPMENT_STATUS: Record<OrderShipmentStatus, BadgeConfig> = {
  NOT_SHIPPED: { label: 'Not shipped', variant: 'outline' },
  PICKUP_PENDING: { label: 'Pickup pending', variant: 'secondary' },
  IN_TRANSIT: { label: 'In transit', variant: 'secondary' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', variant: 'warning' },
  DELIVERED: { label: 'Delivered', variant: 'success' },
  DELIVERY_FAILED: { label: 'Delivery failed', variant: 'destructive' },
  RETURNING: { label: 'Returning', variant: 'warning' },
  RETURNED: { label: 'Returned', variant: 'secondary' },
  LOST: { label: 'Lost', variant: 'destructive' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const ORDER_STEP: Record<OrderStep, BadgeConfig> = {
  PLACED: { label: 'Placed', variant: 'outline' },
  PACKING: { label: 'Packing', variant: 'warning' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', variant: 'warning' },
  IN_TRANSIT: { label: 'In transit', variant: 'secondary' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', variant: 'warning' },
  HANDED_OVER: { label: 'Handed over', variant: 'success' },
  DELIVERED: { label: 'Delivered', variant: 'success' },
  RETURNING: { label: 'Returning', variant: 'warning' },
  RETURNED: { label: 'Returned', variant: 'secondary' },
};

export const ORDER_MONEY_STATUS: Record<OrderMoneyStatus, BadgeConfig> = {
  UNPAID: { label: 'Unpaid', variant: 'destructive' },
  PAID: { label: 'Paid', variant: 'success' },
  PARTIALLY_PAID: { label: 'Partially paid', variant: 'warning' },
  COD: { label: 'COD', variant: 'outline' },
  COD_PAID: { label: 'COD paid', variant: 'success' },
  REFUND_INITIATED: { label: 'Refund initiated', variant: 'warning' },
  PARTIALLY_REFUNDED: { label: 'Partially refunded', variant: 'secondary' },
  REFUNDED: { label: 'Refunded', variant: 'secondary' },
  REFUND_FAILED: { label: 'Refund failed', variant: 'destructive' },
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  DINE_IN: 'Dine In',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
  B2B: 'B2B',
};

export const ORDER_CHANNEL_LABELS: Record<OrderChannel, string> = {
  ONLINE: 'Online',
  WALK_IN: 'Walk-in',
  STAFF: 'Staff',
  PURCHASE_ORDER: 'Purchase Order',
};
