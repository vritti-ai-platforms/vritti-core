import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatePriceSearchSequenceFormData, PricingCreated } from '@/schemas/pricing';
import { createPriceSearchSequence } from '@/services/organization/pricing.service';

export function useCreatePriceSearchSequence(
  options?: Omit<UseMutationOptions<PricingCreated, AxiosError, CreatePriceSearchSequenceFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PricingCreated, AxiosError, CreatePriceSearchSequenceFormData>({
    ...options,
    mutationFn: createPriceSearchSequence,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceSearchSequences]);
      options?.onSuccess?.(...args);
    },
  });
}
