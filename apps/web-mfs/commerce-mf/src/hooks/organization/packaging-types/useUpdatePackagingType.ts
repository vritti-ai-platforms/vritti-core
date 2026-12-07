import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePackagingTypeVars } from '@/schemas/packaging-types';
import { updatePackagingType } from '@/services/organization/packaging-types.service';

// Updates a packaging type and refreshes the list, its details and the pickers
export function useUpdatePackagingType(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdatePackagingTypeVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdatePackagingTypeVars>({
    ...options,
    mutationFn: updatePackagingType,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.packagingTypes]);
      options?.onSuccess?.(...args);
    },
  });
}
