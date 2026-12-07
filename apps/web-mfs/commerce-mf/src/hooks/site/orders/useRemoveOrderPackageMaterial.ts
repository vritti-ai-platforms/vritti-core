import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RemoveOrderPackageMaterialVars } from '@/schemas/orders';
import { removeOrderPackageMaterial } from '@/services/site/orders.service';

// Takes a material out of a package, restocking or wasting it, and refreshes the readers of what it wrote
export function useRemoveOrderPackageMaterial(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RemoveOrderPackageMaterialVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, RemoveOrderPackageMaterialVars>({
    ...options,
    mutationFn: removeOrderPackageMaterial,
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
