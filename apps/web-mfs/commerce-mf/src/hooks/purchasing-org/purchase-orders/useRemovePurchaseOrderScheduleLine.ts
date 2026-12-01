import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchaseOrderScheduleLineRef } from '@/schemas/purchase-orders';
import { removePurchaseOrderScheduleLine } from '@/services/purchasing-org/purchase-orders.service';

// Takes a schedule line off a draft purchase order, returning its quantity to its purchase
export function useRemovePurchaseOrderScheduleLine(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseOrderScheduleLineRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseOrderScheduleLineRef>({
    ...options,
    mutationFn: removePurchaseOrderScheduleLine,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderItems, Tables.purchaseOrders, Tables.purchaseItemAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
