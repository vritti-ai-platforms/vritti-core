import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deletePackagingType } from '@/services/organization/packaging-types.service';
import { PACKAGING_TYPE_KEY } from './keys';

// Deletes a packaging type, its items going with it and its packages keeping no type, and refreshes their readers
export function useDeletePackagingType(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deletePackagingType,
    onSuccess: (...args) => {
      // The deleted type's details are gone; drop them rather than refetch a 404
      queryClient.removeQueries({ queryKey: PACKAGING_TYPE_KEY(args[1]) });
      invalidateWrites(queryClient, [Tables.packagingTypes, Tables.packagingTypeItems, Tables.deliveryPackages]);
      options?.onSuccess?.(...args);
    },
  });
}
