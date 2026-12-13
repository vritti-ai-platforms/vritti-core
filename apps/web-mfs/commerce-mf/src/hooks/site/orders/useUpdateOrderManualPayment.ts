import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateOrderManualPaymentVars } from '@/schemas/orders';
import { updateOrderManualPayment } from '@/services/site/orders.service';

// Changes a payment recorded against the order
export function useUpdateOrderManualPayment(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateOrderManualPaymentVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UpdateOrderManualPaymentVars>({
    ...options,
    mutationFn: updateOrderManualPayment,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderManualPayments]);
      options?.onSuccess?.(...args);
    },
  });
}
