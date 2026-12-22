import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseRefPayload } from '@/schemas/purchases';
import { submitPurchase } from '@/services/purchasing-org/purchases.service';

// Sends a purchase of the purchasing organization's own for approval and refreshes it
export function useSubmitPurchase(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseRefPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseRefPayload>({
    ...options,
    mutationFn: submitPurchase,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases, Tables.purchaseItems]);
      options?.onSuccess?.(...args);
    },
  });
}
