import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddPurchaseAllocationsFromPreferredPayload } from '@/schemas/purchases';
import { addPurchaseAllocationsFromPreferred } from '@/services/purchasing-org/purchases.service';

// Allocates items to their sites' preferred suppliers and refreshes what shows allocations
export function useAddPurchaseAllocationsFromPreferred(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, AddPurchaseAllocationsFromPreferredPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, AddPurchaseAllocationsFromPreferredPayload>({
    ...options,
    mutationFn: addPurchaseAllocationsFromPreferred,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseItemAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
