import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReverseOrderDeliveryVars } from '@/schemas/orders';
import { reverseOrderDelivery } from '@/services/site/orders.service';

// Takes a delivery to another of our sites back, and refreshes the readers of what it wrote
export function useReverseOrderDelivery(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReverseOrderDeliveryVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, ReverseOrderDeliveryVars>({
    ...options,
    mutationFn: reverseOrderDelivery,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orders,
        Tables.orderItems,
        Tables.orderItemQuantAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
        Tables.customerBilling,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
