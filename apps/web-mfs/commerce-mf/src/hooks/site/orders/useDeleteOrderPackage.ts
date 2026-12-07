import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { DeleteOrderPackageVars } from '@/schemas/orders';
import { deleteOrderPackage } from '@/services/site/orders.service';

// Deletes an open, empty package, restocking or wasting its material, and refreshes the readers of what it wrote
export function useDeleteOrderPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, DeleteOrderPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, DeleteOrderPackageVars>({
    ...options,
    mutationFn: deleteOrderPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orderPackages,
        Tables.orderPackageInventoryItems,
        Tables.orderItemQuantAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
