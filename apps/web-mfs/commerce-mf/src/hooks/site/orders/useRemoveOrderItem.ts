import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderItemRef } from '@/schemas/orders';
import { removeOrderItem } from '@/services/site/orders.service';

// Removes one line of an order staff placed; the order's totals change with it
export function useRemoveOrderItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, OrderItemRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, OrderItemRef>({
    ...options,
    mutationFn: removeOrderItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderItems, Tables.orderItemComponents, Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
