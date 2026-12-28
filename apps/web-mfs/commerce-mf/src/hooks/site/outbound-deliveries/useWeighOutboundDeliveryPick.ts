import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OutboundDeliveryPickList, WeighOutboundDeliveryPickVars } from '@/schemas/outbound-deliveries';
import { weighOutboundDeliveryPick } from '@/services/site/outbound-deliveries.service';

export function useWeighOutboundDeliveryPick(
  options?: Omit<UseMutationOptions<OutboundDeliveryPickList, AxiosError, WeighOutboundDeliveryPickVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryPickList, AxiosError, WeighOutboundDeliveryPickVars>({
    ...options,
    mutationFn: weighOutboundDeliveryPick,
    onSuccess: (...args) => {
      // The last pieces of a batch correct its stock when they weigh something else
      invalidateWrites(queryClient, [
        Tables.deliveryAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
        Tables.stockAdjustments,
        Tables.stockAdjustmentLines,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
