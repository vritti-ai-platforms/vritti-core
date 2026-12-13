import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetOrderPaymentStatusVars } from '@/schemas/orders';
import { setOrderPaymentStatus } from '@/services/site/orders.service';

// Sets where the order's money stands, as staff say
export function useSetOrderPaymentStatus(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetOrderPaymentStatusVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, SetOrderPaymentStatusVars>({
    ...options,
    mutationFn: setOrderPaymentStatus,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
