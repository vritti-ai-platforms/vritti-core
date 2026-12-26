import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deletePriceExclusionGroup } from '@/services/organization/pricing.service';

export function useDeletePriceExclusionGroup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deletePriceExclusionGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceExclusionGroups]);
      options?.onSuccess?.(...args);
    },
  });
}
