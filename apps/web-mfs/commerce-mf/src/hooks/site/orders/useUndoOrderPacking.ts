import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UndoOrderPackingVars } from '@/schemas/orders';
import { undoOrderPacking } from '@/services/site/orders.service';

// Sends the order back to Packing in progress and refreshes the readers of what it wrote, moved stock included
export function useUndoOrderPacking(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UndoOrderPackingVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UndoOrderPackingVars>({
    ...options,
    mutationFn: undoOrderPacking,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orders,
        Tables.orderItems,
        Tables.orderItemQuantAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemSerials,
        Tables.inventoryItemLedger,
        Tables.orderPackages,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
