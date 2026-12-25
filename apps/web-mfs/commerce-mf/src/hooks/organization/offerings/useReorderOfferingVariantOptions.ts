import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReorderOfferingVariantOptionsData } from '@/schemas/offerings';
import { reorderOfferingVariantOptions } from '@/services/organization/offerings.service';

// Sets the order of an offering's variant options and refreshes the offering
export function useReorderOfferingVariantOptions(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReorderOfferingVariantOptionsData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ReorderOfferingVariantOptionsData>({
    ...options,
    mutationFn: reorderOfferingVariantOptions,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.offeringProperties, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
