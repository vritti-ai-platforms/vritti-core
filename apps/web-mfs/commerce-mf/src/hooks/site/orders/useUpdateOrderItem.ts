import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateOrderItemVars } from '@/schemas/orders';
import { updateOrderItem } from '@/services/site/orders.service';

// Changes one line of an order staff placed; the order's totals change with it
export function useUpdateOrderItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateOrderItemVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UpdateOrderItemVars>({
    ...options,
    mutationFn: updateOrderItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderItems, Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
