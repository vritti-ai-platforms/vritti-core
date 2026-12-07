import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePackagingTypeItemVars } from '@/schemas/packaging-types';
import { updatePackagingTypeItem } from '@/services/organization/packaging-types.service';

// Changes the quantity one package of the type uses of an item
export function useUpdatePackagingTypeItem(
  packagingTypeId: string,
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdatePackagingTypeItemVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdatePackagingTypeItemVars>({
    ...options,
    mutationFn: ({ itemId, ...data }) => updatePackagingTypeItem(packagingTypeId, itemId, data),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.packagingTypeItems]);
      options?.onSuccess?.(...args);
    },
  });
}
