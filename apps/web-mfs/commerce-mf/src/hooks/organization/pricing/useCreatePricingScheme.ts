import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatePricingSchemeFormData, PricingCreated } from '@/schemas/pricing';
import { createPricingScheme } from '@/services/organization/pricing.service';

export function useCreatePricingScheme(
  options?: Omit<UseMutationOptions<PricingCreated, AxiosError, CreatePricingSchemeFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PricingCreated, AxiosError, CreatePricingSchemeFormData>({
    ...options,
    mutationFn: createPricingScheme,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.pricingSchemes]);
      options?.onSuccess?.(...args);
    },
  });
}
