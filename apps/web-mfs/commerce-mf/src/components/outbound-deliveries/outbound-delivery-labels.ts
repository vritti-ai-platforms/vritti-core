import type {
  OutboundDeliveryKind,
  OutboundDeliveryShipmentStatus,
  OutboundDeliveryStatus,
  OutboundDeliveryStep,
} from '@/schemas/outbound-deliveries';

type BadgeConfig = { label: string; variant: 'secondary' | 'outline' | 'destructive' | 'warning' | 'success' };

export const OUTBOUND_DELIVERY_STATUS: Record<OutboundDeliveryStatus, BadgeConfig> = {
  WAITING: { label: 'Waiting', variant: 'outline' },
  PACKING: { label: 'Packing', variant: 'warning' },
  PACKED: { label: 'Create Shipment', variant: 'warning' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', variant: 'warning' },
  SHIPPED: { label: 'Shipped', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const OUTBOUND_DELIVERY_SHIPMENT_STATUS: Record<OutboundDeliveryShipmentStatus, BadgeConfig> = {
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

export const OUTBOUND_DELIVERY_STEP: Record<OutboundDeliveryStep, BadgeConfig> = {
  WAITING: { label: 'Waiting', variant: 'outline' },
  PACKING: { label: 'Packing', variant: 'warning' },
  READY_FOR_PICKUP: { label: 'Ready for pickup', variant: 'warning' },
  IN_TRANSIT: { label: 'In transit', variant: 'secondary' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', variant: 'warning' },
  HANDED_OVER: { label: 'Handed over', variant: 'success' },
  DELIVERED: { label: 'Delivered', variant: 'success' },
  RETURNING: { label: 'Returning', variant: 'warning' },
  RETURNED: { label: 'Returned', variant: 'secondary' },
  CANCELLED: { label: 'Cancelled', variant: 'destructive' },
};

export const OUTBOUND_DELIVERY_KIND_LABELS: Record<OutboundDeliveryKind, string> = {
  SALE: 'Sale',
  TRANSFER: 'Transfer',
  INTERCOMPANY: 'Intercompany',
};
