import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedOrder, CreateOrderPayload } from '@/schemas/orders';
import { createOrder } from '@/services/site/orders.service';

// Opens an order staff take for a customer, with no items yet
export function useCreateOrder(
  options?: Omit<UseMutationOptions<CreateResponse<CreatedOrder>, AxiosError, CreateOrderPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<CreatedOrder>, AxiosError, CreateOrderPayload>({
    ...options,
    mutationFn: createOrder,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
