import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';

import { deleteEWayBillThreshold } from '@/services/organization/e-way-bill-thresholds.service';

// Removes a state's own threshold, so the default applies there again
export function useDeleteEWayBillThreshold(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteEWayBillThreshold,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.eWayBillThresholds]);
      options?.onSuccess?.(...args);
    },
  });
}
