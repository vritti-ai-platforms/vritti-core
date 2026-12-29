import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddSupplierBillingLineVars } from '@/schemas/supplier-billing';
import { addSupplierBillingLine } from '@/services/legal-entity/supplier-billing.service';

// Adds an item line to an invoice and refreshes the legal entity's invoices and purchase orders
export function useAddSupplierBillingLine(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, AddSupplierBillingLineVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, AddSupplierBillingLineVars>({
    ...options,
    mutationFn: addSupplierBillingLine,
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
