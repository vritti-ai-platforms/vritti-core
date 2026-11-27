import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateSupplierBillingPayload, SupplierBilling } from '@/schemas/supplier-billing';
import { createSupplierBilling } from '@/services/site/supplier-billing.service';

// Records a draft invoice from a supplier at the session site and refreshes the site's invoices and the supplier's tab
// counts
export function useCreateSupplierBilling(
  options?: Omit<UseMutationOptions<SupplierBilling, AxiosError, CreateSupplierBillingPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SupplierBilling, AxiosError, CreateSupplierBillingPayload>({
    ...options,
    mutationFn: createSupplierBilling,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.supplierBilling]);
      options?.onSuccess?.(...args);
    },
  });
}
