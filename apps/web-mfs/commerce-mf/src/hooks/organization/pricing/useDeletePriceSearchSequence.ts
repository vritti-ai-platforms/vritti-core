import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deletePriceSearchSequence } from '@/services/organization/pricing.service';

export function useDeletePriceSearchSequence(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deletePriceSearchSequence,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceSearchSequences]);
      options?.onSuccess?.(...args);
    },
  });
}
