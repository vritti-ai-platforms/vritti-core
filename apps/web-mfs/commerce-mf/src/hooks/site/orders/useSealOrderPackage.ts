import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SealOrderPackageVars } from '@/schemas/orders';
import { sealOrderPackage } from '@/services/site/orders.service';

// Seals a package with its weight and sizes and refreshes the order
export function useSealOrderPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SealOrderPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, SealOrderPackageVars>({
    ...options,
    mutationFn: sealOrderPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderPackages]);
      options?.onSuccess?.(...args);
    },
  });
}
