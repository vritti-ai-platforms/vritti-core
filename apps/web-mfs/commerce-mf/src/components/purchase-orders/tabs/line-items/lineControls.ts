import {
  type PurchaseOrderDetail,
  type PurchaseOrderItemData,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
} from '@/schemas/purchase-orders';
import { OTHER_GROUP_ORDER_TIP } from '../../otherGroup';

const SENT_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.SENT,
  PurchaseOrderStatusValues.CONFIRMED,
  PurchaseOrderStatusValues.DELIVERY_COMPLETED,
];

// Whether the supplier has the order, so its lines can be delivered and invoiced
export function isSentOrder(purchaseOrder: Pick<PurchaseOrderDetail, 'status'>): boolean {
  return SENT_STATUSES.includes(purchaseOrder.status);
}

// Explains why how a line is delivered and invoiced can no longer change, or nothing while it can
export function controlsLockedReason(purchaseOrder: PurchaseOrderDetail): string | undefined {
  if (!purchaseOrder.isCallersGroup) return OTHER_GROUP_ORDER_TIP;
  if (purchaseOrder.status === PurchaseOrderStatusValues.CANCELLED) return 'This order is cancelled.';
  return undefined;
}

// Explains why a line's delivery cannot be completed or opened again, or nothing while it can
export function completionLockedReason(purchaseOrder: PurchaseOrderDetail): string | undefined {
  const lockedReason = controlsLockedReason(purchaseOrder);
  if (lockedReason) return lockedReason;
  return isSentOrder(purchaseOrder) ? undefined : 'The order is not sent yet.';
}

// How far a line's delivery may stray, as its table cell reads
export function deliveryLimitsText(
  line: Pick<PurchaseOrderItemData, 'underDeliveryTolerancePct' | 'overDeliveryTolerancePct' | 'unlimitedOverDelivery'>,
): string {
  const over = line.unlimitedOverDelivery ? 'any extra' : `${line.overDeliveryTolerancePct}% over`;
  return `${line.underDeliveryTolerancePct}% short, ${over}`;
}
