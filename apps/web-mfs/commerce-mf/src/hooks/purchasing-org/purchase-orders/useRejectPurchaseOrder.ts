import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RejectPurchaseOrderPayload } from '@/schemas/purchase-orders';
import { rejectPurchaseOrder } from '@/services/purchasing-org/purchase-orders.service';

// Rejects a purchase order waiting for approval back to draft with a reason
export function useRejectPurchaseOrder(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RejectPurchaseOrderPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, RejectPurchaseOrderPayload>({
    ...options,
    mutationFn: rejectPurchaseOrder,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrders]);
      options?.onSuccess?.(...args);
    },
  });
}
