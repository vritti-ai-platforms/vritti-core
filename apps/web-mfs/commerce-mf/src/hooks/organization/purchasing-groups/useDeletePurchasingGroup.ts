import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deletePurchasingGroup } from '@/services/organization/purchasing-groups.service';

// Deletes a purchasing group and refreshes the table and the pickers
export function useDeletePurchasingGroup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deletePurchasingGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchasingGroups]);
      options?.onSuccess?.(...args);
    },
  });
}
