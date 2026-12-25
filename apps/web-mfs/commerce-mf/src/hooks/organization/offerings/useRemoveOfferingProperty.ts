import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RemoveOfferingPropertyData } from '@/schemas/offerings';
import { removeOfferingProperty } from '@/services/organization/offerings.service';

// Takes a property chosen on an offering off it and refreshes the offering
export function useRemoveOfferingProperty(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RemoveOfferingPropertyData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, RemoveOfferingPropertyData>({
    ...options,
    mutationFn: removeOfferingProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.offeringProperties, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
