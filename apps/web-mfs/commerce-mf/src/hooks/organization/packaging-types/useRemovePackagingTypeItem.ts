import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { removePackagingTypeItem } from '@/services/organization/packaging-types.service';

// Removes an item from the type and refreshes its item list and the list's item counts
export function useRemovePackagingTypeItem(
  packagingTypeId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: (itemId) => removePackagingTypeItem(packagingTypeId, itemId),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.packagingTypeItems]);
      options?.onSuccess?.(...args);
    },
  });
}
