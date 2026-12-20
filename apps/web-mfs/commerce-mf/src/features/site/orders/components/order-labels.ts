import type { OrderChannel, OrderMoneyStatus, OrderStatus, OrderType } from '@/schemas/orders';

type BadgeConfig = { label: string; variant: 'secondary' | 'outline' | 'destructive' | 'warning' | 'success' };

export const ORDER_STATUS: Record<OrderStatus, BadgeConfig> = {
  UNFULFILLED: { label: 'Open', variant: 'outline' },
  PARTIALLY_FULFILLED: { label: 'Partly delivered', variant: 'warning' },
  FULFILLED: { label: 'Delivered', variant: 'success' },
  CANCELLED_BEFORE_FULFILLMENT: { label: 'Cancelled before delivery', variant: 'destructive' },
  CANCELLED_AFTER_FULFILLMENT: { label: 'Cancelled after delivery', variant: 'destructive' },
  RETURN_INITIATED: { label: 'Return initiated', variant: 'warning' },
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
