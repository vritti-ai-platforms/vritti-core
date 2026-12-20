import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderStatus } from '@/schemas/orders';
import type { MaterialReturn } from '@/schemas/outbound-deliveries';
import { updateOrderStatus } from '@/services/site/orders.service';

type Variables = { id: string; status: OrderStatus; materialReturns?: MaterialReturn[] };

export function useUpdateOrderStatus(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, Variables>({
    ...options,
    mutationFn: updateOrderStatus,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
