import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedPurchaseSupplierBilling, CreatePurchaseSupplierBillingPayload } from '@/schemas/purchases';
import { createPurchaseSupplierBilling } from '@/services/legal-entity/purchases.service';

// Drafts a supplier's invoice of its posted receipts and refreshes the purchases and their documents
export function useCreatePurchaseSupplierBilling(
  options?: Omit<
    UseMutationOptions<
      CreateResponse<CreatedPurchaseSupplierBilling>,
      AxiosError,
      CreatePurchaseSupplierBillingPayload
    >,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedPurchaseSupplierBilling>, AxiosError, CreatePurchaseSupplierBillingPayload>({
    ...options,
    mutationFn: createPurchaseSupplierBilling,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.supplierBilling,
        Tables.supplierBillingLines,
        Tables.supplierBillingHolds,
        Tables.purchases,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
