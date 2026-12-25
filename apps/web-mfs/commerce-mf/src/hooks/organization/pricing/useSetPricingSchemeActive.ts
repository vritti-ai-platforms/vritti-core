import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { setPricingSchemeActive } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  isActive: boolean;
}

// Activates or deactivates a pricing scheme and refreshes its table
export function useSetPricingSchemeActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: setPricingSchemeActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.pricingSchemes]);
      options?.onSuccess?.(...args);
    },
  });
}
