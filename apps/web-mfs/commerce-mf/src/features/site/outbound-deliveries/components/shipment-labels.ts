import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { ShipmentStatus } from '@/schemas/outbound-deliveries';

export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  PICKUP_PENDING: 'Pickup pending',
  IN_TRANSIT: 'In transit',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery failed',
  RETURNING: 'Returning',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled',
  LOST: 'Lost',
};

export const SHIPMENT_STATUS_BADGE: Record<ShipmentStatus, NonNullable<BadgeProps['variant']>> = {
  PICKUP_PENDING: 'default',
  IN_TRANSIT: 'info',
  OUT_FOR_DELIVERY: 'warning',
  DELIVERED: 'success',
  DELIVERY_FAILED: 'destructive',
  RETURNING: 'warning',
  RETURNED: 'secondary',
  CANCELLED: 'destructive',
  LOST: 'destructive',
};
