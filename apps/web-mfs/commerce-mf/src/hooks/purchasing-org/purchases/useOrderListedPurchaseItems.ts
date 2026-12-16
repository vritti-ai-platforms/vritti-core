import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderListedPurchaseItemsPayload } from '@/schemas/purchases';
import { orderListedPurchaseItems } from '@/services/purchasing-org/purchases.service';

// Puts allocations picked on the item list onto draft POs and refreshes their purchases and the POs
export function useOrderListedPurchaseItems(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, OrderListedPurchaseItemsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, OrderListedPurchaseItemsPayload>({
    ...options,
    mutationFn: orderListedPurchaseItems,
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
