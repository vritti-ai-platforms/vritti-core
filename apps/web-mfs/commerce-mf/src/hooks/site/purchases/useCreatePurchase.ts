import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedPurchase, CreateSitePurchasePayload } from '@/schemas/purchases';
import { createPurchase } from '@/services/site/purchases.service';

// Raises a purchase for the site and refreshes the purchases
export function useCreatePurchase(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedPurchase>, AxiosError, CreateSitePurchasePayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedPurchase>, AxiosError, CreateSitePurchasePayload>({
    ...options,
    mutationFn: createPurchase,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases]);
      options?.onSuccess?.(...args);
    },
  });
}
