import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatePriceElementFormData, PricingCreated } from '@/schemas/pricing';
import { createPriceElement } from '@/services/organization/pricing.service';

export function useCreatePriceElement(
  options?: Omit<UseMutationOptions<PricingCreated, AxiosError, CreatePriceElementFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PricingCreated, AxiosError, CreatePriceElementFormData>({
    ...options,
    mutationFn: createPriceElement,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceElements]);
      options?.onSuccess?.(...args);
    },
  });
}
