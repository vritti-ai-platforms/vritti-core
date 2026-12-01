import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { BulkAddPurchaseItemsPayload, CreatedPurchaseItems } from '@/schemas/purchases';
import { bulkAddPurchaseItems } from '@/services/purchasing-org/purchases.service';

// Adds many items to a purchase at once and refreshes everything that reads its items
export function useBulkAddPurchaseItems(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedPurchaseItems>, AxiosError, BulkAddPurchaseItemsPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedPurchaseItems>, AxiosError, BulkAddPurchaseItemsPayload>({
    ...options,
    mutationFn: bulkAddPurchaseItems,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseItems]);
      options?.onSuccess?.(...args);
    },
  });
}
