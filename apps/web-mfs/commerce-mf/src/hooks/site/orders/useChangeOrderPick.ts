import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ChangeOrderPickPayload, OrderPickList } from '@/schemas/orders';
import { changeOrderPick } from '@/services/site/orders.service';

type Variables = { id: string; allocationId: string } & ChangeOrderPickPayload;

export function useChangeOrderPick(
  options?: Omit<UseMutationOptions<OrderPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderPickList, AxiosError, Variables>({
    ...options,
    mutationFn: changeOrderPick,
    onSuccess: (...args) => {
      // The stock held moves between quants (and serial units); stock named damaged is written off by an adjustment
      invalidateWrites(queryClient, [
        Tables.orderItemQuantAllocations,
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
