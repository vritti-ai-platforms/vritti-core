import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ChangeOutboundDeliveryPickPayload, OutboundDeliveryPickList } from '@/schemas/outbound-deliveries';
import { changeOutboundDeliveryPick } from '@/services/site/outbound-deliveries.service';

type Variables = { id: string; allocationId: string } & ChangeOutboundDeliveryPickPayload;

export function useChangeOutboundDeliveryPick(
  options?: Omit<UseMutationOptions<OutboundDeliveryPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryPickList, AxiosError, Variables>({
    ...options,
    mutationFn: changeOutboundDeliveryPick,
    onSuccess: (...args) => {
      // The stock held moves between quants (and serial units); stock named damaged is written off by an adjustment
      invalidateWrites(queryClient, [
        Tables.deliveryAllocations,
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
