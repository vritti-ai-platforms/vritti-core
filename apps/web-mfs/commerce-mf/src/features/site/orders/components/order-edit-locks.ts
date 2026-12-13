import type { OrderEditLock } from '@/schemas/orders';

// Why an order's items or charges cannot be changed, as a tip on the control that would change them
export const ORDER_EDIT_LOCK_TIPS: Record<OrderEditLock, string> = {
  NOT_STAFF_ORDER: 'Only orders taken by staff can be changed. This one came from its checkout.',
  NOT_UNFULFILLED: 'Only an unfulfilled order can be changed.',
  ON_HOLD: 'Lift the hold to change this order.',
  STOCK_SET_ASIDE: 'Stock is already set aside or packed for this order, so its items are fixed.',
};
