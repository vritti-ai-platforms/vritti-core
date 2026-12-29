import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateSupplierBillingLineVars } from '@/schemas/supplier-billing';
import { updateSupplierBillingLine } from '@/services/legal-entity/supplier-billing.service';

// Updates a line of an invoice and refreshes the legal entity's invoices and purchase orders
export function useUpdateSupplierBillingLine(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateSupplierBillingLineVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateSupplierBillingLineVars>({
    ...options,
    mutationFn: updateSupplierBillingLine,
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
