import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { bulkDeleteVariants } from '@/services/legal-entity/offerings.service';

export function useBulkDeleteOfferingVariants(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, { offeringId: string; ids: string[] }>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, { offeringId: string; ids: string[] }>({
    ...options,
    mutationFn: bulkDeleteVariants,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.offeringVariants,
        Tables.offeringVariantValues,
        Tables.offeringVariantAttributeValues,
        Tables.offeringBom,
        Tables.catalogListings,
        Tables.catalogListingPrices,
        Tables.catalogListingChannelExclusions,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
