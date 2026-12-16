import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseItemIdsPayload } from '@/schemas/purchases';
import { unreleasePurchaseItems } from '@/services/purchasing-org/purchases.service';

// Takes a purchase's released items back to allocating and refreshes the purchase and the draft POs they left
export function useUnreleasePurchaseItems(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseItemIdsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseItemIdsPayload>({
    ...options,
    mutationFn: unreleasePurchaseItems,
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
