import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddOrderPackageMaterialsVars } from '@/schemas/orders';
import { addOrderPackageMaterials } from '@/services/site/orders.service';

// Adds several packaging materials to a package in one go, taking them out of stock, and refreshes the readers of what
// it wrote
export function useAddOrderPackageMaterials(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, AddOrderPackageMaterialsVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, AddOrderPackageMaterialsVars>({
    ...options,
    mutationFn: addOrderPackageMaterials,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orderPackageInventoryItems,
        Tables.orderItemQuantAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
