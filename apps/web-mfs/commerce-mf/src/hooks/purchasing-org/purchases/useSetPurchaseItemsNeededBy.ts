import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetPurchaseItemsNeededByPayload } from '@/schemas/purchases';
import { setPurchaseItemsNeededBy } from '@/services/purchasing-org/purchases.service';

export function useSetPurchaseItemsNeededBy(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetPurchaseItemsNeededByPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetPurchaseItemsNeededByPayload>({
    ...options,
    mutationFn: setPurchaseItemsNeededBy,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseItems, Tables.purchaseItemAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
