import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deletePricingScheme } from '@/services/organization/pricing.service';

export function useDeletePricingScheme(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deletePricingScheme,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.pricingSchemes]);
      options?.onSuccess?.(...args);
    },
  });
}
