import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateSupplierBillingPayload, SupplierBilling } from '@/schemas/supplier-billing';
import { createSupplierBilling } from '@/services/legal-entity/supplier-billing.service';

// Records a draft invoice from a supplier at one of the legal entity's sites and refreshes its invoices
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
