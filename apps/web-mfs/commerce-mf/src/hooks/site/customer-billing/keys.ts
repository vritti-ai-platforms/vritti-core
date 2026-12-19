import type { CustomerBillingView } from '@/schemas/customer-billing';

export const CUSTOMER_BILLING_KEY = ['commerce', 'customer-billing'] as const;
export const CUSTOMER_BILLING_TABLE_KEY = [...CUSTOMER_BILLING_KEY, 'table'] as const;
export const CUSTOMER_BILLING_VIEW_TABLE_KEY = (view: CustomerBillingView) =>
  [...CUSTOMER_BILLING_TABLE_KEY, view] as const;
export const CUSTOMER_BILLING_DETAIL_KEY = (id: string) => [...CUSTOMER_BILLING_KEY, id] as const;
