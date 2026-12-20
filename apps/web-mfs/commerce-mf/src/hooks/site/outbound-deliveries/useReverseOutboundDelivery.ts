import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReverseOutboundDeliveryVars } from '@/schemas/outbound-deliveries';
import { reverseOutboundDelivery } from '@/services/site/outbound-deliveries.service';

// Takes a delivery to another of our sites back, and refreshes the readers of what it wrote
export function useReverseOutboundDelivery(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReverseOutboundDeliveryVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, ReverseOutboundDeliveryVars>({
    ...options,
    mutationFn: reverseOutboundDelivery,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.outboundDeliveries,
        Tables.orders,
        Tables.orderItems,
        Tables.deliveryAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
        Tables.customerBilling,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
