import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateEWayBillThresholdPayload } from '@/schemas/e-way-bill-thresholds';
import { updateEWayBillThreshold } from '@/services/organization/e-way-bill-thresholds.service';

// Changes a state's e-way bill threshold
export function useUpdateEWayBillThreshold(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateEWayBillThresholdPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateEWayBillThresholdPayload>({
    ...options,
    mutationFn: updateEWayBillThreshold,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.eWayBillThresholds]);
      options?.onSuccess?.(...args);
    },
  });
}
