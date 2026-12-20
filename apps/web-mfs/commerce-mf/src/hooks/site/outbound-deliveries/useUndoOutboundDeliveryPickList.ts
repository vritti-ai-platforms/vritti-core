import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UndoOutboundDeliveryPickListVars } from '@/schemas/outbound-deliveries';
import { undoOutboundDeliveryPickList } from '@/services/site/outbound-deliveries.service';

// Sends the delivery back to Waiting and refreshes the readers of what it wrote, package material included
export function useUndoOutboundDeliveryPickList(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UndoOutboundDeliveryPickListVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UndoOutboundDeliveryPickListVars>({
    ...options,
    mutationFn: undoOutboundDeliveryPickList,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.orders,
        Tables.orderItems,
        Tables.deliveryAllocations,
        Tables.deliveryPackages,
        Tables.deliveryPackageItems,
        Tables.deliveryPackageMaterials,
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
