import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetOfferingPropertyVariantData } from '@/schemas/offerings';
import { setOfferingPropertyVariant } from '@/services/organization/offerings.service';

// Marks or unmarks a property as a variant option and refreshes the offering
export function useSetOfferingPropertyVariant(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetOfferingPropertyVariantData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetOfferingPropertyVariantData>({
    ...options,
    mutationFn: setOfferingPropertyVariant,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.offeringProperties, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
