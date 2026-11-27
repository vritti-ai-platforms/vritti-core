import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SupplierBillingRef } from '@/schemas/supplier-billing';
import { deleteSupplierBilling } from '@/services/legal-entity/supplier-billing.service';

// Deletes a draft invoice and refreshes the legal entity's invoices and purchase orders
export function useDeleteSupplierBilling(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SupplierBillingRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SupplierBillingRef>({
    ...options,
    mutationFn: deleteSupplierBilling,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.supplierBilling, Tables.supplierBillingLines, Tables.supplierBillingHolds]);
      options?.onSuccess?.(...args);
    },
  });
}
