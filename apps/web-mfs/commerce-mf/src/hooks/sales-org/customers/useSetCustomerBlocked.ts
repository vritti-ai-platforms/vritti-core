import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetCustomerBlockedPayload } from '@/schemas/customers';
import { setCustomerBlocked } from '@/services/sales-org/customers.service';

export function useSetCustomerBlocked(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetCustomerBlockedPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetCustomerBlockedPayload>({
    ...options,
    mutationFn: setCustomerBlocked,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.customers]);
      options?.onSuccess?.(...args);
    },
  });
}
