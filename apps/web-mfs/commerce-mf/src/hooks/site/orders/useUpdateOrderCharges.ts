import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateOrderChargesVars } from '@/schemas/orders';
import { updateOrderCharges } from '@/services/site/orders.service';

// Sets the delivery charge and discount of an order staff placed
export function useUpdateOrderCharges(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateOrderChargesVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UpdateOrderChargesVars>({
    ...options,
    mutationFn: updateOrderCharges,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
