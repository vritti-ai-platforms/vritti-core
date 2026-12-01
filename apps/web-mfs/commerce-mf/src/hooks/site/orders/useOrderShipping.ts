import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderShipping } from '@/schemas/orders';
import { getOrderShipping } from '@/services/site/orders.service';
import { ORDER_SHIPPING_KEY } from './keys';

// The site's couriers, its pickup address and the order's shipments, for booking a courier
export function useOrderShipping(
  id: string | null,
  options?: Omit<UseQueryOptions<OrderShipping, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OrderShipping, AxiosError>({
    queryKey: ORDER_SHIPPING_KEY(id ?? ''),
    queryFn: () => getOrderShipping(id as string),
    enabled: !!id,
    ...options,
  });
}
