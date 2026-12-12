import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderShipmentTracking } from '@/schemas/orders';
import { getOrderShipmentTracking } from '@/services/site/orders.service';
import { ORDER_SHIPMENT_TRACKING_KEY } from './keys';

// Asks the courier where the shipment's packages stand each time the view opens, never on window focus
export function useOrderShipmentTracking(
  id: string | null,
  shipmentId: string | null,
  options?: Omit<UseQueryOptions<OrderShipmentTracking, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OrderShipmentTracking, AxiosError>({
    queryKey: ORDER_SHIPMENT_TRACKING_KEY(id ?? '', shipmentId ?? ''),
    queryFn: () => getOrderShipmentTracking(id as string, shipmentId as string),
    enabled: !!id && !!shipmentId,
    staleTime: 0,
    refetchOnWindowFocus: false,
    // Shows a failed read in the card with a way to try again, not as the page's error
    throwOnError: false,
    ...options,
  });
}
