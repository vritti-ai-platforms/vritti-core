import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { approvePurchaseOrder } from '@/services/purchasing-org/purchase-orders.service';

// Approves a purchase order waiting for approval
export function useApprovePurchaseOrder(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: approvePurchaseOrder,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrders]);
      options?.onSuccess?.(...args);
    },
  });
}
