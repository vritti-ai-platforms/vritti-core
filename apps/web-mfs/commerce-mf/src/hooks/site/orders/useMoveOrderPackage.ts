import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { MoveOrderPackageVars } from '@/schemas/orders';
import { moveOrderPackage } from '@/services/site/orders.service';

// Moves a packed package to another shipping area; its held stock moves with it, written to the ledger
export function useMoveOrderPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, MoveOrderPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, MoveOrderPackageVars>({
    ...options,
    mutationFn: moveOrderPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orderPackages,
        Tables.orderItemQuantAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
