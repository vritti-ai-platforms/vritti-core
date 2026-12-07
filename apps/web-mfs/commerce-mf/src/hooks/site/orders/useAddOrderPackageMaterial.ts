import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddOrderPackageMaterialVars, CreatedOrderPackageMaterial } from '@/schemas/orders';
import { addOrderPackageMaterial } from '@/services/site/orders.service';

// Adds packaging material to a package, taking it out of stock, and refreshes the readers of what it wrote
export function useAddOrderPackageMaterial(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedOrderPackageMaterial>, AxiosError, AddOrderPackageMaterialVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<CreatedOrderPackageMaterial>, AxiosError, AddOrderPackageMaterialVars>({
    ...options,
    mutationFn: addOrderPackageMaterial,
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
