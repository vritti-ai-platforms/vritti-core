import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { BulkSetVariantsPropertyValuesData } from '@/schemas/offerings';
import { bulkSetVariantsPropertyValues } from '@/services/organization/offerings.service';

// Sets one property across many variants and refreshes them
export function useBulkSetOfferingVariantsPropertyValues(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, BulkSetVariantsPropertyValuesData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, BulkSetVariantsPropertyValuesData>({
    ...options,
    mutationFn: bulkSetVariantsPropertyValues,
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
