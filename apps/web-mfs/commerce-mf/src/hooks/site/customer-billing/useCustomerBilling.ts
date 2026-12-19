import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { CustomerBillingDetail } from '@/schemas/customer-billing';
import { getCustomerBilling } from '@/services/site/customer-billing.service';
import { CUSTOMER_BILLING_DETAIL_KEY } from './keys';

// Fetches an invoice with its lines, taxes and source
export function useCustomerBilling(id: string) {
  return useSuspenseQuery<CustomerBillingDetail, AxiosError>({
    queryKey: CUSTOMER_BILLING_DETAIL_KEY(id),
    queryFn: () => getCustomerBilling(id),
  });
}
