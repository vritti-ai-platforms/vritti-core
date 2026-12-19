import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderDelivery } from '@/schemas/orders';
import { getOrderDeliveries } from '@/services/site/orders.service';
import { ORDER_DELIVERIES_KEY } from './keys';

// The deliveries an order left in, with the customer invoice each was billed on
export function useOrderDeliveries(
  id: string,
  options?: Omit<UseQueryOptions<OrderDelivery[], AxiosError>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<OrderDelivery[], AxiosError>({
    queryKey: ORDER_DELIVERIES_KEY(id),
    queryFn: () => getOrderDeliveries(id),
    ...options,
  });
}
