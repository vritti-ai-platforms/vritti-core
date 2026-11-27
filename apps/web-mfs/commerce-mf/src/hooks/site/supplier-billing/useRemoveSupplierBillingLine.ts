import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RemoveSupplierBillingLineVars } from '@/schemas/supplier-billing';
import { removeSupplierBillingLine } from '@/services/site/supplier-billing.service';

// Removes a line from an invoice through its supplier and refreshes the site's invoices and purchase orders
export function useRemoveSupplierBillingLine(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RemoveSupplierBillingLineVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, RemoveSupplierBillingLineVars>({
    ...options,
    mutationFn: removeSupplierBillingLine,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.supplierBillingLines,
        Tables.supplierBilling,
        Tables.supplierBillingHolds,
        Tables.purchaseOrderItems,
        Tables.purchaseOrders,
        Tables.inventoryItemQuants,
        Tables.inventoryItemCosts,
        Tables.inventoryItemQuantCosts,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
