import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReleasePurchaseItemsPayload } from '@/schemas/purchases';
import { releasePurchaseItems } from '@/services/purchasing-org/purchases.service';

// Releases a purchase's items for ordering and refreshes the purchase and the draft POs they joined
export function useReleasePurchaseItems(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReleasePurchaseItemsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ReleasePurchaseItemsPayload>({
    ...options,
    mutationFn: releasePurchaseItems,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.purchases,
        Tables.stockTransfers,
        Tables.stockTransferItems,
        Tables.purchaseItems,
        Tables.purchaseItemAllocations,
        Tables.purchaseOrders,
        Tables.purchaseOrderItems,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
