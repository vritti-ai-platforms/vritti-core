import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { cancelInboundDelivery } from '@/services/site/inbound-deliveries.service';

// Cancels a delivery no goods receipt names
export function useCancelInboundDelivery(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: cancelInboundDelivery,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.inboundDeliveries]);
      options?.onSuccess?.(...args);
    },
  });
}
