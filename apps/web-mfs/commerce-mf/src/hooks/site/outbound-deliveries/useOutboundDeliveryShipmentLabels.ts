import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryShipmentLabels, OutboundDeliveryShipmentRef } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryShipmentLabels } from '@/services/site/outbound-deliveries.service';

// Fetches the shipment's labels from its courier when asked, since a label link is short-lived and never cached
export function useOutboundDeliveryShipmentLabels(
  options?: Omit<
    UseMutationOptions<OutboundDeliveryShipmentLabels, AxiosError, OutboundDeliveryShipmentRef>,
    'mutationFn'
  >,
) {
  return useMutation<OutboundDeliveryShipmentLabels, AxiosError, OutboundDeliveryShipmentRef>({
    ...options,
    mutationFn: getOutboundDeliveryShipmentLabels,
  });
}
