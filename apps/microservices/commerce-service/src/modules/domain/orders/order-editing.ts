import { type Order, OrderSourceValues, OrderStatusValues } from '@/db/schema';
import type { OrderWithState } from './repositories/orders.repository';

// Why staff cannot change an order's items or charges now
export const OrderEditLockValues = {
  NOT_STAFF_ORDER: 'NOT_STAFF_ORDER' as const,
  NOT_UNFULFILLED: 'NOT_UNFULFILLED' as const,
  ON_HOLD: 'ON_HOLD' as const,
  STOCK_SET_ASIDE: 'STOCK_SET_ASIDE' as const,
};
export type OrderEditLock = (typeof OrderEditLockValues)[keyof typeof OrderEditLockValues];

type EditableOrder = Pick<Order, 'channel' | 'status' | 'onHold'>;

// What stops staff changing the order's charges: only an order staff placed takes them, while it still waits, unpaused
export function orderChargesLock(order: EditableOrder): OrderEditLock | null {
  if (order.channel !== OrderSourceValues.STAFF) return OrderEditLockValues.NOT_STAFF_ORDER;
  if (order.status !== OrderStatusValues.UNFULFILLED) return OrderEditLockValues.NOT_UNFULFILLED;
  if (order.onHold) return OrderEditLockValues.ON_HOLD;
  return null;
}

// What stops staff changing the order's items: as for its charges, and also once stock is set aside or packed for it
export function orderItemsLock(
  order: EditableOrder & Pick<OrderWithState, 'allocationCount' | 'packageCount'>,
): OrderEditLock | null {
  const lock = orderChargesLock(order);
  if (lock) return lock;
  if (order.allocationCount > 0 || order.packageCount > 0) return OrderEditLockValues.STOCK_SET_ASIDE;
  return null;
}
