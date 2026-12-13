import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddOrderItemsVars, CreatedOrderItem } from '@/schemas/orders';
import { addOrderItems } from '@/services/site/orders.service';

// Adds inventory items the site carries to an order staff placed; the order's totals change with them
export function useAddOrderItems(
  options?: Omit<UseMutationOptions<CreateResponse<CreatedOrderItem[]>, AxiosError, AddOrderItemsVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<CreatedOrderItem[]>, AxiosError, AddOrderItemsVars>({
    ...options,
    mutationFn: addOrderItems,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderItems, Tables.orderItemComponents, Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
