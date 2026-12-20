import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderOutboundDelivery } from '@/schemas/orders';
import { getOrderOutboundDeliveries } from '@/services/site/orders.service';
import { ORDER_OUTBOUND_DELIVERIES_KEY } from './keys';

// The deliveries an order left in, with the customer invoice each was billed on
export function useOrderOutboundDeliveries(
  id: string,
  options?: Omit<UseQueryOptions<OrderOutboundDelivery[], AxiosError>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<OrderOutboundDelivery[], AxiosError>({
    queryKey: ORDER_OUTBOUND_DELIVERIES_KEY(id),
    queryFn: () => getOrderOutboundDeliveries(id),
    ...options,
  });
}
