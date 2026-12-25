import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePricingSchemeFormData } from '@/schemas/pricing';
import { updatePricingScheme } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  data: UpdatePricingSchemeFormData;
}

export function useUpdatePricingScheme(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updatePricingScheme,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.pricingSchemes]);
      options?.onSuccess?.(...args);
    },
  });
}
