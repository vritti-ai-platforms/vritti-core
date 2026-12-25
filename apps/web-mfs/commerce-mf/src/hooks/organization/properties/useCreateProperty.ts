import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedProperty, CreatePropertyPayload } from '@/schemas/properties';
import { createProperty } from '@/services/organization/properties.service';

// Creates a property and refreshes the table and the pickers
export function useCreateProperty(
  options?: Omit<UseMutationOptions<CreateResponse<CreatedProperty>, AxiosError, CreatePropertyPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedProperty>, AxiosError, CreatePropertyPayload>({
    ...options,
    mutationFn: createProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.properties, Tables.propertyValues]);
      options?.onSuccess?.(...args);
    },
  });
}
