import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedOrderManualPayment, CreateOrderManualPaymentVars } from '@/schemas/orders';
import { createOrderManualPayment } from '@/services/site/orders.service';

// Records a payment staff took for the order outside any gateway
export function useCreateOrderManualPayment(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedOrderManualPayment>, AxiosError, CreateOrderManualPaymentVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<CreatedOrderManualPayment>, AxiosError, CreateOrderManualPaymentVars>({
    ...options,
    mutationFn: createOrderManualPayment,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderManualPayments]);
      options?.onSuccess?.(...args);
    },
  });
}
