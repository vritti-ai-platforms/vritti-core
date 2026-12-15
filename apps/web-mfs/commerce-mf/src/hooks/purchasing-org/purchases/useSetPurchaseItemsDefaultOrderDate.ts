import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetPurchaseItemsDefaultOrderDatePayload } from '@/schemas/purchases';
import { setPurchaseItemsDefaultOrderDate } from '@/services/purchasing-org/purchases.service';

export function useSetPurchaseItemsDefaultOrderDate(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, SetPurchaseItemsDefaultOrderDatePayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetPurchaseItemsDefaultOrderDatePayload>({
    ...options,
    mutationFn: setPurchaseItemsDefaultOrderDate,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseItems, Tables.purchaseItemAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
