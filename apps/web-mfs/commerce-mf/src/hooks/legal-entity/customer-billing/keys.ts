import type { LeCustomerBillingView } from '@/schemas/customer-billing';

export const LE_CUSTOMER_BILLING_KEY = ['commerce', 'le', 'customer-billing'] as const;
export const LE_CUSTOMER_BILLING_TABLE_KEY = [...LE_CUSTOMER_BILLING_KEY, 'table'] as const;
export const LE_CUSTOMER_BILLING_VIEW_TABLE_KEY = (view: LeCustomerBillingView) =>
  [...LE_CUSTOMER_BILLING_TABLE_KEY, view] as const;
export const LE_CUSTOMER_BILLING_DETAIL_KEY = (id: string) => [...LE_CUSTOMER_BILLING_KEY, id] as const;
