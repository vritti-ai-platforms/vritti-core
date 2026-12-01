import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { setPurchasingGroupActive } from '@/services/organization/purchasing-groups.service';

type Vars = { id: string; isActive: boolean };

// Activates or deactivates a purchasing group and refreshes the table and the pickers
export function useSetPurchasingGroupActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: setPurchasingGroupActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchasingGroups]);
      options?.onSuccess?.(...args);
    },
  });
}
