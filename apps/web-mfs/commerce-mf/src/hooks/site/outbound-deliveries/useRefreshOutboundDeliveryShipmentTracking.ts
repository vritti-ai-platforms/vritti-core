import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OutboundDeliveryShipmentTracking } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryShipmentTracking } from '@/services/site/outbound-deliveries.service';

type Variables = { id: string; shipmentId: string };

// Asks the courier where the shipment stands when pressed, then reads the delivery and its shipping again
export function useRefreshOutboundDeliveryShipmentTracking(
  options?: Omit<UseMutationOptions<OutboundDeliveryShipmentTracking, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryShipmentTracking, AxiosError, Variables>({
    ...options,
    mutationFn: ({ id, shipmentId }) => getOutboundDeliveryShipmentTracking(id, shipmentId),
    onSuccess: (...args) => {
      // Reads the delivery again, since the courier's answer can move the shipment and the delivery with it
      invalidateWrites(queryClient, [Tables.outboundDeliveries]);
      options?.onSuccess?.(...args);
    },
  });
}
