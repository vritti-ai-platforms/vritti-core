import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetOfferingPropertyValuesData } from '@/schemas/offerings';
import { setOfferingPropertyValues } from '@/services/organization/offerings.service';

// Replaces what an offering holds for one property and refreshes its properties and variants
export function useSetOfferingPropertyValues(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetOfferingPropertyValuesData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetOfferingPropertyValuesData>({
    ...options,
    mutationFn: setOfferingPropertyValues,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.offeringPropertyValues, Tables.propertyValues, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
