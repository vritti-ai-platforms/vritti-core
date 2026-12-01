import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { BulkRemovePurchaseItemsPayload } from '@/schemas/purchases';
import { bulkRemovePurchaseItems } from '@/services/purchasing-org/purchases.service';

// Removes many items from a purchase at once and refreshes the purchase's header, items
export function useBulkRemovePurchaseItems(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, BulkRemovePurchaseItemsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, BulkRemovePurchaseItemsPayload>({
    ...options,
    mutationFn: bulkRemovePurchaseItems,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.purchaseItems,
        Tables.purchaseItemAllocations,
        Tables.supplierQuotationItems,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
