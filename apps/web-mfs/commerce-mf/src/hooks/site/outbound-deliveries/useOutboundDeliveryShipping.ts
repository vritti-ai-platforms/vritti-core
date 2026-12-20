import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryShipping } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryShipping } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_SHIPPING_KEY } from './keys';

// The site's couriers, its pickup address and the delivery's shipments, for booking a courier
export function useOutboundDeliveryShipping(
  id: string | null,
  options?: Omit<UseQueryOptions<OutboundDeliveryShipping, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OutboundDeliveryShipping, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_SHIPPING_KEY(id ?? ''),
    queryFn: () => getOutboundDeliveryShipping(id as string),
    enabled: !!id,
    ...options,
  });
}
