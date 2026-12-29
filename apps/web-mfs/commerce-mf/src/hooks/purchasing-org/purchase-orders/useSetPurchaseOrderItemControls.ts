import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetPurchaseOrderItemControlsPayload } from '@/schemas/purchase-orders';
import { setPurchaseOrderItemControls } from '@/services/purchasing-org/purchase-orders.service';

// Changes how a line of a purchase order is delivered and invoiced
export function useSetPurchaseOrderItemControls(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetPurchaseOrderItemControlsPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetPurchaseOrderItemControlsPayload>({
    ...options,
    mutationFn: setPurchaseOrderItemControls,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderItems, Tables.purchaseOrders, Tables.purchaseItemAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
