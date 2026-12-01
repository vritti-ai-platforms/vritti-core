import type {
  OrderChannel,
  OrderMoneyStatus,
  OrderShipmentStatus,
  OrderStatus,
  OrderStep,
  OrderType,
} from '@/schemas/orders';

type BadgeConfig = { label: string; variant: 'secondary' | 'outline' | 'destructive'; className?: string };

const WARNING = 'bg-warning/15 text-warning';
const SUCCESS = 'bg-success/15 text-success';

export const ORDER_STATUS: Record<OrderStatus, BadgeConfig> = {
  UNFULFILLED: { label: 'Unfulfilled', variant: 'outline' },
  PACKING_IN_PROGRESS: { label: 'Packing in progress', variant: 'secondary', className: WARNING },
  SHIPMENT_PENDING: { label: 'Shipment pending', variant: 'secondary', className: WARNING },
  READY_FOR_PICKUP: { label: 'Ready for pickup', variant: 'secondary', className: WARNING },
  FULFILLED: { label: 'Fulfilled', variant: 'secondary', className: SUCCESS },
  PARTIALLY_FULFILLED: { label: 'Partially fulfilled', variant: 'secondary', className: WARNING },
  CANCELLED_BEFORE_FULFILLMENT: { label: 'Cancelled before fulfillment', variant: 'destructive' },
  CANCELLED_AFTER_FULFILLMENT: { label: 'Cancelled after fulfillment', variant: 'destructive' },
  RETURN_INITIATED: { label: 'Return initiated', variant: 'secondary', className: WARNING },
  RETURNED: { label: 'Returned', variant: 'secondary' },
};

export const ORDER_SHIPMENT_STATUS: Record<OrderShipmentStatus, BadgeConfig> = {
  NOT_SHIPPED: { label: 'Not shipped', variant: 'outline' },
  PICKUP_PENDING: { label: 'Pickup pending', variant: 'secondary' },
  IN_TRANSIT: { label: 'In transit', variant: 'secondary' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', variant: 'secondary', className: WARNING },
  DELIVERED: { label: 'Delivered', variant: 'secondary', className: SUCCESS },
  DELIVERY_FAILED: { label: 'Delivery failed', variant: 'destructive' },
  RETURNING: { label: 'Returning', variant: 'secondary', className: WARNING },
  RETURNED: { label: 'Returned', variant: 'secondary' },
  LOST: { label: 'Lost', variant: 'destructive' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const ORDER_STEP: Record<OrderStep, BadgeConfig> = {
  PLACED: { label: 'Placed', variant: 'outline' },
  PACKING: { label: 'Packing', variant: 'secondary', className: WARNING },
  READY_FOR_PICKUP: { label: 'Ready for pickup', variant: 'secondary', className: WARNING },
  IN_TRANSIT: { label: 'In transit', variant: 'secondary' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', variant: 'secondary', className: WARNING },
  HANDED_OVER: { label: 'Handed over', variant: 'secondary', className: SUCCESS },
  DELIVERED: { label: 'Delivered', variant: 'secondary', className: SUCCESS },
  RETURNING: { label: 'Returning', variant: 'secondary', className: WARNING },
  RETURNED: { label: 'Returned', variant: 'secondary' },
};

export const ORDER_MONEY_STATUS: Record<OrderMoneyStatus, BadgeConfig> = {
  PAID: { label: 'Paid', variant: 'secondary', className: SUCCESS },
  PARTIALLY_PAID: { label: 'Partially paid', variant: 'secondary', className: WARNING },
  COD: { label: 'COD', variant: 'outline' },
  COD_PAID: { label: 'COD paid', variant: 'secondary', className: SUCCESS },
  REFUND_INITIATED: { label: 'Refund initiated', variant: 'secondary', className: WARNING },
  PARTIALLY_REFUNDED: { label: 'Partially refunded', variant: 'secondary' },
  REFUNDED: { label: 'Refunded', variant: 'secondary' },
  REFUND_FAILED: { label: 'Refund failed', variant: 'destructive' },
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  DINE_IN: 'Dine In',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

export const ORDER_CHANNEL_LABELS: Record<OrderChannel, string> = {
  ONLINE: 'Online',
  WALK_IN: 'Walk-in',
};
