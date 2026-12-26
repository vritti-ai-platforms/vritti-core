import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatePriceExclusionGroupFormData, PricingCreated } from '@/schemas/pricing';
import { createPriceExclusionGroup } from '@/services/organization/pricing.service';

export function useCreatePriceExclusionGroup(
  options?: Omit<UseMutationOptions<PricingCreated, AxiosError, CreatePriceExclusionGroupFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PricingCreated, AxiosError, CreatePriceExclusionGroupFormData>({
    ...options,
    mutationFn: createPriceExclusionGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceExclusionGroups]);
      options?.onSuccess?.(...args);
    },
  });
}
