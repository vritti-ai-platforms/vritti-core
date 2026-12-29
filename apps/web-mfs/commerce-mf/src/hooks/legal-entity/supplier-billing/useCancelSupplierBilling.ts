import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SupplierBillingRef } from '@/schemas/supplier-billing';
import { cancelSupplierBilling } from '@/services/legal-entity/supplier-billing.service';

// Cancels an invoice and refreshes the legal entity's invoices and purchase orders
export function useCancelSupplierBilling(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SupplierBillingRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SupplierBillingRef>({
    ...options,
    mutationFn: cancelSupplierBilling,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.supplierBilling,
        Tables.purchaseOrderItems,
        Tables.purchaseOrders,
        Tables.inventoryItemQuants,
        Tables.inventoryItemCosts,
        Tables.inventoryItemQuantCosts,
        Tables.importLandedCosts,
        Tables.supplierBillingLines,
        Tables.purchases,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
