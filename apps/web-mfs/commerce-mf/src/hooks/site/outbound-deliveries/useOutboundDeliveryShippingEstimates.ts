import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryShippingEstimates } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryShippingEstimates } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_SHIPPING_ESTIMATES_KEY } from './keys';

// What each of the site's couriers would charge to carry the delivery's sealed packages
export function useOutboundDeliveryShippingEstimates(
  id: string | null,
  options?: Omit<UseQueryOptions<OutboundDeliveryShippingEstimates, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OutboundDeliveryShippingEstimates, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_SHIPPING_ESTIMATES_KEY(id ?? ''),
    queryFn: () => getOutboundDeliveryShippingEstimates(id as string),
    enabled: !!id,
    ...options,
  });
}
