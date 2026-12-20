import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryShipmentTracking } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryShipmentTracking } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_SHIPMENT_TRACKING_KEY } from './keys';

// Asks the courier where the shipment's packages stand each time the view opens, never on window focus
export function useOutboundDeliveryShipmentTracking(
  id: string | null,
  shipmentId: string | null,
  options?: Omit<UseQueryOptions<OutboundDeliveryShipmentTracking, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OutboundDeliveryShipmentTracking, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_SHIPMENT_TRACKING_KEY(id ?? '', shipmentId ?? ''),
    queryFn: () => getOutboundDeliveryShipmentTracking(id as string, shipmentId as string),
    enabled: !!id && !!shipmentId,
    staleTime: 0,
    refetchOnWindowFocus: false,
    // Shows a failed read in the card with a way to try again, not as the page's error
    throwOnError: false,
    ...options,
  });
}
