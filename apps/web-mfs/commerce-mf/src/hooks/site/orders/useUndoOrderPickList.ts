import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UndoOrderPickListVars } from '@/schemas/orders';
import { undoOrderPickList } from '@/services/site/orders.service';

// Sends the order back to Unfulfilled and refreshes the readers of what it wrote, package material included
export function useUndoOrderPickList(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UndoOrderPickListVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UndoOrderPickListVars>({
    ...options,
    mutationFn: undoOrderPickList,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orders,
        Tables.orderItems,
        Tables.orderItemQuantAllocations,
        Tables.orderPackages,
        Tables.orderPackageItems,
        Tables.orderPackageInventoryItems,
        Tables.inventoryItemQuants,
        Tables.inventoryItemSerials,
        Tables.inventoryItemLedger,
        Tables.stockAdjustments,
        Tables.stockAdjustmentLines,
        Tables.stockAdjustmentLineItems,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
