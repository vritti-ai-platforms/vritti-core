import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddOfferingPropertyData } from '@/schemas/offerings';
import { addOfferingProperty } from '@/services/organization/offerings.service';

// Puts a property directly on one offering and refreshes its properties
export function useAddOfferingProperty(
  options?: Omit<UseMutationOptions<CreateResponse<{ id: string }>, AxiosError, AddOfferingPropertyData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<{ id: string }>, AxiosError, AddOfferingPropertyData>({
    ...options,
    mutationFn: addOfferingProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.offeringProperties]);
      options?.onSuccess?.(...args);
    },
  });
}
