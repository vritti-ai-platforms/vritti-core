export const ORDERS_KEY = ['commerce', 'orders'] as const;
export const ORDERS_TABLE_KEY = [...ORDERS_KEY, 'table'] as const;
export const ORDER_KEY = (id: string) => [...ORDERS_KEY, id] as const;
export const ORDER_COUNTS_KEY = (id: string) => [...ORDER_KEY(id), 'counts'] as const;
export const ORDER_OUTBOUND_DELIVERIES_KEY = (id: string) => [...ORDER_KEY(id), 'deliveries'] as const;
export const ORDER_PAYMENTS_KEY = (id: string) => [...ORDER_KEY(id), 'payments'] as const;
export const ORDER_MANUAL_PAYMENTS_KEY = (id: string) => [...ORDER_KEY(id), 'manual-payments'] as const;
