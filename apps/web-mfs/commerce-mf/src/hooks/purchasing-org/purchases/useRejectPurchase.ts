import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RejectPurchasePayload } from '@/schemas/purchases';
import { rejectPurchase } from '@/services/purchasing-org/purchases.service';

// Sends a submitted purchase back to its site and refreshes it
export function useRejectPurchase(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RejectPurchasePayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, RejectPurchasePayload>({
    ...options,
    mutationFn: rejectPurchase,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases, Tables.purchaseItems]);
      options?.onSuccess?.(...args);
    },
  });
}
