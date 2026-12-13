import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderManualPaymentRef } from '@/schemas/orders';
import { deleteOrderManualPayment } from '@/services/site/orders.service';

// Deletes a payment recorded against the order
export function useDeleteOrderManualPayment(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, OrderManualPaymentRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, OrderManualPaymentRef>({
    ...options,
    mutationFn: deleteOrderManualPayment,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderManualPayments]);
      options?.onSuccess?.(...args);
    },
  });
}
