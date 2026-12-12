import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SupplierCounts, SupplierDetail } from '@/schemas/suppliers';
import { getSupplier, getSupplierCounts } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIER_COUNTS_KEY, ORG_SUPPLIER_KEY } from './keys';

// Fetches a supplier of the organization for its page
export function useSupplier(id: string) {
  return useSuspenseQuery<SupplierDetail, AxiosError>({
    queryKey: ORG_SUPPLIER_KEY(id),
    queryFn: () => getSupplier(id),
  });
}

// Fetches how many items, quotations and people a supplier has, one per tab; under the supplier's key, so whatever
// refreshes the supplier refreshes them
export function useSupplierCounts(id: string) {
  return useQuery<SupplierCounts, AxiosError>({
    queryKey: ORG_SUPPLIER_COUNTS_KEY(id),
    queryFn: () => getSupplierCounts(id),
  });
}
