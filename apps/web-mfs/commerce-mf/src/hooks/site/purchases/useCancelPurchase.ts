import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CancelPurchasePayload } from '@/schemas/purchases';
import { cancelPurchase } from '@/services/site/purchases.service';

// Cancels a purchase the site raised, while nothing of it is allocated, and refreshes it
export function useCancelPurchase(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, CancelPurchasePayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, CancelPurchasePayload>({
    ...options,
    mutationFn: cancelPurchase,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases]);
      options?.onSuccess?.(...args);
    },
  });
}
