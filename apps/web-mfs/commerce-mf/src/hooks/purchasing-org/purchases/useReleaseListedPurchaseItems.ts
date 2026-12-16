import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReleaseListedPurchaseItemsPayload } from '@/schemas/purchases';
import { releaseListedPurchaseItems } from '@/services/purchasing-org/purchases.service';

// Releases items picked on the item list across their purchases and refreshes them and the draft POs they joined
export function useReleaseListedPurchaseItems(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReleaseListedPurchaseItemsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ReleaseListedPurchaseItemsPayload>({
    ...options,
    mutationFn: releaseListedPurchaseItems,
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
