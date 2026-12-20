import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OutboundDeliveryShipment } from '@/schemas/outbound-deliveries';
import { cancelOutboundDeliveryShipment } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_SHIPPING_KEY } from './keys';

type Variables = { id: string; shipmentId: string };

export function useCancelOutboundDeliveryShipment(
  options?: Omit<UseMutationOptions<OutboundDeliveryShipment, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryShipment, AxiosError, Variables>({
    ...options,
    mutationFn: cancelOutboundDeliveryShipment,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_SHIPPING_KEY(variables.id) });
      // The booking moves the delivery between Shipment pending and Ready for pickup
      invalidateWrites(queryClient, [Tables.outboundDeliveries]);
      options?.onSuccess?.(...args);
    },
  });
}
