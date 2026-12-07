import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddPackagingTypeItemFormData, CreatedPackagingTypeItem } from '@/schemas/packaging-types';
import { addPackagingTypeItem } from '@/services/organization/packaging-types.service';

// Adds a packaging item to the type and refreshes its item list and the list's item counts
export function useAddPackagingTypeItem(
  packagingTypeId: string,
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedPackagingTypeItem>, AxiosError, AddPackagingTypeItemFormData>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedPackagingTypeItem>, AxiosError, AddPackagingTypeItemFormData>({
    ...options,
    mutationFn: (data) => addPackagingTypeItem(packagingTypeId, data),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.packagingTypeItems]);
      options?.onSuccess?.(...args);
    },
  });
}
