import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { addPricingStarterSetup } from '@/services/organization/pricing.service';

// Adds the ready-made pricing setup and refreshes every pricing table
export function useAddPricingStarterSetup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, void>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, void>({
    ...options,
    mutationFn: addPricingStarterSetup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceSearchSequences, Tables.priceElements, Tables.pricingSchemes]);
      options?.onSuccess?.(...args);
    },
  });
}
