export const ORDERS_KEY = ['commerce', 'orders'] as const;
export const ORDERS_TABLE_KEY = [...ORDERS_KEY, 'table'] as const;
export const ORDER_KEY = (id: string) => [...ORDERS_KEY, id] as const;
export const ORDER_COUNTS_KEY = (id: string) => [...ORDER_KEY(id), 'counts'] as const;
export const ORDER_PAYMENTS_KEY = (id: string) => [...ORDER_KEY(id), 'payments'] as const;
export const ORDER_PICK_LIST_KEY = (id: string) => [...ORDER_KEY(id), 'pick-list'] as const;
export const ORDER_SHIPPING_KEY = (id: string) => [...ORDER_KEY(id), 'shipping'] as const;
export const ORDER_SHIPPING_ESTIMATES_KEY = (id: string, weightGrams?: number) =>
  [...ORDER_SHIPPING_KEY(id), 'estimates', weightGrams ?? 'default'] as const;
