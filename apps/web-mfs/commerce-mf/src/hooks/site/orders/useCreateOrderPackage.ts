import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedOrderPackage, CreateOrderPackageVars } from '@/schemas/orders';
import { createOrderPackage } from '@/services/site/orders.service';

// Opens a new package on the order, taking its packaging type's material out of stock, and refreshes the readers of what it wrote
export function useCreateOrderPackage(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedOrderPackage>, AxiosError, CreateOrderPackageVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<CreatedOrderPackage>, AxiosError, CreateOrderPackageVars>({
    ...options,
    mutationFn: createOrderPackage,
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
