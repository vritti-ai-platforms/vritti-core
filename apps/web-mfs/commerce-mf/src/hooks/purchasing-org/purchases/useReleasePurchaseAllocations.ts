import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReleasePurchaseAllocationsPayload } from '@/schemas/purchases';
import { releasePurchaseAllocations } from '@/services/purchasing-org/purchases.service';

// Releases a purchase's allocations on their own and refreshes the purchase and the draft POs they joined
export function useReleasePurchaseAllocations(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReleasePurchaseAllocationsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ReleasePurchaseAllocationsPayload>({
    ...options,
    mutationFn: releasePurchaseAllocations,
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
