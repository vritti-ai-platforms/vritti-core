import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deleteProperty } from '@/services/organization/properties.service';

// Deletes a property and refreshes the table and the pickers
export function useDeleteProperty(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.properties, Tables.propertyValues]);
      options?.onSuccess?.(...args);
    },
  });
}
