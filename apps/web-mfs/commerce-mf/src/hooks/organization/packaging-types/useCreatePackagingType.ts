import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedPackagingType, CreatePackagingTypePayload } from '@/schemas/packaging-types';
import { createPackagingType } from '@/services/organization/packaging-types.service';

// Creates a packaging type and refreshes the list and the pickers
export function useCreatePackagingType(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedPackagingType>, AxiosError, CreatePackagingTypePayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedPackagingType>, AxiosError, CreatePackagingTypePayload>({
    ...options,
    mutationFn: createPackagingType,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.packagingTypes]);
      options?.onSuccess?.(...args);
    },
  });
}
