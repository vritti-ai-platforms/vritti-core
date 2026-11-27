import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SupplierBillingCounts, SupplierBillingRef } from '@/schemas/supplier-billing';
import { getSupplierBillingCounts } from '@/services/site/supplier-billing.service';
import { SITE_SUPPLIER_BILLING_COUNTS_KEY } from './keys';

// Fetches how many lines and holds one of the supplier's invoices has, one per tab; under the invoice's key, so
// whatever refreshes the invoice refreshes them
export function useSupplierBillingCounts(invoice: SupplierBillingRef) {
  return useQuery<SupplierBillingCounts, AxiosError>({
    queryKey: SITE_SUPPLIER_BILLING_COUNTS_KEY(invoice.supplierId, invoice.id),
    queryFn: () => getSupplierBillingCounts(invoice.supplierId, invoice.id),
  });
}
