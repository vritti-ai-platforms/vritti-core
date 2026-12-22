import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseRefPayload } from '@/schemas/purchases';
import { approvePurchase } from '@/services/purchasing-org/purchases.service';

// Approves a site's purchase and refreshes it
export function useApprovePurchase(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseRefPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseRefPayload>({
    ...options,
    mutationFn: approvePurchase,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases, Tables.purchaseItems]);
      options?.onSuccess?.(...args);
    },
  });
}
