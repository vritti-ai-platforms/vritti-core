import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderPackageVars } from '@/schemas/orders';
import { reopenOrderPackage } from '@/services/site/orders.service';

// Reopens a sealed package and refreshes the order
export function useReopenOrderPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, OrderPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, OrderPackageVars>({
    ...options,
    mutationFn: reopenOrderPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderPackages]);
      options?.onSuccess?.(...args);
    },
  });
}
