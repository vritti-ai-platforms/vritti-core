import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateOrderPackageMaterialVars } from '@/schemas/orders';
import { updateOrderPackageMaterial } from '@/services/site/orders.service';

// Changes how much of a material a package uses, taking or returning the difference, and refreshes its readers
export function useUpdateOrderPackageMaterial(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateOrderPackageMaterialVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UpdateOrderPackageMaterialVars>({
    ...options,
    mutationFn: updateOrderPackageMaterial,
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
