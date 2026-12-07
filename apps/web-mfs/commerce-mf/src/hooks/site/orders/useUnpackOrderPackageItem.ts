import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UnpackOrderPackageItemVars } from '@/schemas/orders';
import { unpackOrderPackageItem } from '@/services/site/orders.service';

// Takes packed stock back out of a package, unverifying its pick, and refreshes the order
export function useUnpackOrderPackageItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UnpackOrderPackageItemVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UnpackOrderPackageItemVars>({
    ...options,
    mutationFn: unpackOrderPackageItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderPackageItems, Tables.orderItemQuantAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
