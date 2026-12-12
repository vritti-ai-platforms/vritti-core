import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderShippingEstimates } from '@/schemas/orders';
import { getOrderShippingEstimates } from '@/services/site/orders.service';
import { ORDER_SHIPPING_ESTIMATES_KEY } from './keys';

// What each of the site's couriers would charge to carry the order's sealed packages
export function useOrderShippingEstimates(
  id: string | null,
  options?: Omit<UseQueryOptions<OrderShippingEstimates, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OrderShippingEstimates, AxiosError>({
    queryKey: ORDER_SHIPPING_ESTIMATES_KEY(id ?? ''),
    queryFn: () => getOrderShippingEstimates(id as string),
    enabled: !!id,
    ...options,
  });
}
