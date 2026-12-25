import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatePriceListFormData, PricingCreated } from '@/schemas/pricing';
import { createPriceList } from '@/services/organization/pricing.service';

export function useCreatePriceList(
  options?: Omit<UseMutationOptions<PricingCreated, AxiosError, CreatePriceListFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<PricingCreated, AxiosError, CreatePriceListFormData>({
    ...options,
    mutationFn: createPriceList,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceLists]);
      options?.onSuccess?.(...args);
    },
  });
}
