import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SupplierBillingCounts, SupplierBillingRef } from '@/schemas/supplier-billing';
import { getSupplierBillingCounts } from '@/services/legal-entity/supplier-billing.service';
import { LE_SUPPLIER_BILLING_COUNTS_KEY } from './keys';

// Fetches how many lines and holds an invoice has, one per tab; under the invoice's key, so whatever refreshes the
// invoice refreshes them
export function useSupplierBillingCounts(invoice: SupplierBillingRef) {
  return useQuery<SupplierBillingCounts, AxiosError>({
    queryKey: LE_SUPPLIER_BILLING_COUNTS_KEY(invoice.id),
    queryFn: () => getSupplierBillingCounts(invoice.id),
  });
}
