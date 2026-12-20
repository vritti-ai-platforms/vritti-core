import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UndoOutboundDeliveryPackingVars } from '@/schemas/outbound-deliveries';
import { undoOutboundDeliveryPacking } from '@/services/site/outbound-deliveries.service';

// Sends the delivery back to Packing and refreshes the readers of what it wrote, moved stock included
export function useUndoOutboundDeliveryPacking(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UndoOutboundDeliveryPackingVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UndoOutboundDeliveryPackingVars>({
    ...options,
    mutationFn: undoOutboundDeliveryPacking,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orders,
        Tables.orderItems,
        Tables.deliveryAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemSerials,
        Tables.inventoryItemLedger,
        Tables.deliveryPackages,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
