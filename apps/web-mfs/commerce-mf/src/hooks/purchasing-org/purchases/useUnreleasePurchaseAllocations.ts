import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseAllocationIdsPayload } from '@/schemas/purchases';
import { unreleasePurchaseAllocations } from '@/services/purchasing-org/purchases.service';

// Takes a purchase's released allocations back to allocating and refreshes the purchase and the draft POs they left
export function useUnreleasePurchaseAllocations(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseAllocationIdsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseAllocationIdsPayload>({
    ...options,
    mutationFn: unreleasePurchaseAllocations,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.purchases,
        Tables.purchaseItems,
        Tables.purchaseItemAllocations,
        Tables.purchaseOrders,
        Tables.purchaseOrderItems,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
