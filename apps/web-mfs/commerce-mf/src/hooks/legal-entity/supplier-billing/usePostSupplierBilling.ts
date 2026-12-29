import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SupplierBillingRef } from '@/schemas/supplier-billing';
import { postSupplierBilling } from '@/services/legal-entity/supplier-billing.service';

// Posts a draft invoice and refreshes the legal entity's invoices and purchase orders
export function usePostSupplierBilling(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SupplierBillingRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SupplierBillingRef>({
    ...options,
    mutationFn: postSupplierBilling,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.supplierBilling,
        Tables.supplierBillingLines,
        Tables.supplierBillingHolds,
        Tables.inventoryItemQuants,
        Tables.inventoryItemCosts,
        Tables.inventoryItemQuantCosts,
        Tables.importLandedCosts,
        Tables.purchaseOrderItems,
        Tables.purchaseOrders,
        Tables.purchases,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
