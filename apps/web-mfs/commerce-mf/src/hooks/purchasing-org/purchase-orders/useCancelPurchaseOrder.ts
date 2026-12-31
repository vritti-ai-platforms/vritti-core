import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { cancelPurchaseOrder } from '@/services/purchasing-org/purchase-orders.service';

// Cancels a purchase order nothing is received against
export function useCancelPurchaseOrder(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: cancelPurchaseOrder,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.purchaseOrders,
        Tables.supplierItems,
        Tables.supplierItemPrices,
        Tables.purchases,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
