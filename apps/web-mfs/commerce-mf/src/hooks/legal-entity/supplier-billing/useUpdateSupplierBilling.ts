import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateSupplierBillingVars } from '@/schemas/supplier-billing';
import { updateSupplierBilling } from '@/services/legal-entity/supplier-billing.service';

// Updates an invoice's header and refreshes the legal entity's invoices and purchase orders
export function useUpdateSupplierBilling(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateSupplierBillingVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateSupplierBillingVars>({
    ...options,
    mutationFn: updateSupplierBilling,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.supplierBilling,
        Tables.supplierBillingHolds,
        Tables.supplierBillingLines,
        Tables.inventoryItemQuants,
        Tables.inventoryItemCosts,
        Tables.inventoryItemQuantCosts,
        Tables.importLandedCosts,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
