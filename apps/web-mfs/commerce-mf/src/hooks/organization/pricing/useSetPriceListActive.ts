import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { setPriceListActive } from '@/services/organization/pricing.service';

interface Vars {
  id: string;
  isActive: boolean;
}

// Activates or deactivates a price list and refreshes its table
export function useSetPriceListActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: setPriceListActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.priceLists]);
      options?.onSuccess?.(...args);
    },
  });
}
