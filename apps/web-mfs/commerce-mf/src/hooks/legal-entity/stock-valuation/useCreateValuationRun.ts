import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateValuationRunFormData, ValuationRunCreated } from '@/schemas/stock-valuation';
import { createValuationRun } from '@/services/legal-entity/stock-valuation.service';

export function useCreateValuationRun(
  options?: Omit<UseMutationOptions<ValuationRunCreated, AxiosError, CreateValuationRunFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<ValuationRunCreated, AxiosError, CreateValuationRunFormData>({
    ...options,
    mutationFn: createValuationRun,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.valuationRuns]);
      options?.onSuccess?.(...args);
    },
  });
}
