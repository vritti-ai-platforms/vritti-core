import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { setPriceElementActive } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  isActive: boolean;
}

// Activates or deactivates a price element and refreshes its table
export function useSetPriceElementActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: setPriceElementActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceElements]);
      options?.onSuccess?.(...args);
    },
  });
}
