import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetVariantPropertyValuesData } from '@/schemas/offerings';
import { setVariantPropertyValues } from '@/services/organization/offerings.service';

// Replaces what one variant holds for a property and refreshes the variant
export function useSetOfferingVariantPropertyValues(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetVariantPropertyValuesData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetVariantPropertyValuesData>({
    ...options,
    mutationFn: setVariantPropertyValues,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.offeringVariantPropertyValues,
        Tables.propertyValues,
        Tables.offeringVariants,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
