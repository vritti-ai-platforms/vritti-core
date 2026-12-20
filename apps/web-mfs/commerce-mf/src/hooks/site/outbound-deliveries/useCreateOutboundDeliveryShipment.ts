import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateOutboundDeliveryShipmentVars, OutboundDeliveryShipment } from '@/schemas/outbound-deliveries';
import { createOutboundDeliveryShipment } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_SHIPPING_KEY } from './keys';

export function useCreateOutboundDeliveryShipment(
  options?: Omit<
    UseMutationOptions<OutboundDeliveryShipment, AxiosError, CreateOutboundDeliveryShipmentVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryShipment, AxiosError, CreateOutboundDeliveryShipmentVars>({
    ...options,
    mutationFn: createOutboundDeliveryShipment,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_SHIPPING_KEY(variables.id) });
      // The booking moves the delivery between Shipment pending and Ready for pickup
      invalidateWrites(queryClient, [Tables.outboundDeliveries]);
      options?.onSuccess?.(...args);
    },
  });
}
