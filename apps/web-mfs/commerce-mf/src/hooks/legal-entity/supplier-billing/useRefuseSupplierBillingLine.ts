import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RefuseSupplierBillingLineVars } from '@/schemas/supplier-billing';
import { refuseSupplierBillingLine } from '@/services/legal-entity/supplier-billing.service';

// Refuses what a line bills of goods not received, or keeps it waiting, and refreshes the legal entity's invoices and purchase orders
export function useRefuseSupplierBillingLine(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RefuseSupplierBillingLineVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, RefuseSupplierBillingLineVars>({
    ...options,
    mutationFn: refuseSupplierBillingLine,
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
        Tables.importLandedCosts,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
