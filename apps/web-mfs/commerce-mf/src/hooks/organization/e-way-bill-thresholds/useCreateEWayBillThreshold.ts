import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedEWayBillThreshold, CreateEWayBillThresholdPayload } from '@/schemas/e-way-bill-thresholds';
import { createEWayBillThreshold } from '@/services/organization/e-way-bill-thresholds.service';

// Sets a state's own e-way bill threshold
export function useCreateEWayBillThreshold(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedEWayBillThreshold>, AxiosError, CreateEWayBillThresholdPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedEWayBillThreshold>, AxiosError, CreateEWayBillThresholdPayload>({
    ...options,
    mutationFn: createEWayBillThreshold,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.eWayBillThresholds]);
      options?.onSuccess?.(...args);
    },
  });
}
