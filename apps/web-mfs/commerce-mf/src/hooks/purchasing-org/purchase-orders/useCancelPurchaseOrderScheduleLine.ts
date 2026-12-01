import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseOrderScheduleLineRef } from '@/schemas/purchase-orders';
import { cancelPurchaseOrderScheduleLine } from '@/services/purchasing-org/purchase-orders.service';

// Cancels what a schedule line of a purchase order past its draft still has open
export function useCancelPurchaseOrderScheduleLine(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseOrderScheduleLineRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseOrderScheduleLineRef>({
    ...options,
    mutationFn: cancelPurchaseOrderScheduleLine,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderItems, Tables.purchaseOrders, Tables.purchaseItemAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
