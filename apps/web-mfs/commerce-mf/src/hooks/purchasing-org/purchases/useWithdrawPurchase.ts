import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseRefPayload } from '@/schemas/purchases';
import { withdrawPurchase } from '@/services/purchasing-org/purchases.service';

// Takes a submitted purchase of the purchasing organization's own back to a draft and refreshes it
export function useWithdrawPurchase(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseRefPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseRefPayload>({
    ...options,
    mutationFn: withdrawPurchase,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases, Tables.purchaseItems]);
      options?.onSuccess?.(...args);
    },
  });
}
