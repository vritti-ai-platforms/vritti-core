import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { LeCustomerBillingDetail } from '@/schemas/customer-billing';
import { getLeCustomerBilling } from '@/services/legal-entity/customer-billing.service';
import { LE_CUSTOMER_BILLING_DETAIL_KEY } from './keys';

// Fetches an invoice with its lines, taxes, credit notes and settlements
export function useLeCustomerBilling(id: string) {
  return useSuspenseQuery<LeCustomerBillingDetail, AxiosError>({
    queryKey: LE_CUSTOMER_BILLING_DETAIL_KEY(id),
    queryFn: () => getLeCustomerBilling(id),
  });
}
