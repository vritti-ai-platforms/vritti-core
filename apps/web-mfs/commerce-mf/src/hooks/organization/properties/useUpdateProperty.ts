import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePropertyData } from '@/schemas/properties';
import { updateProperty } from '@/services/organization/properties.service';

// Updates a property and refreshes every screen showing it
export function useUpdateProperty(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdatePropertyData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdatePropertyData>({
    ...options,
    mutationFn: updateProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.properties, Tables.propertyValues, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
