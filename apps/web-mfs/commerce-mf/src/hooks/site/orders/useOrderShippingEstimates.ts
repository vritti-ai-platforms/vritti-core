import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderShippingEstimates } from '@/schemas/orders';
import { getOrderShippingEstimates } from '@/services/site/orders.service';
import { ORDER_SHIPPING_ESTIMATES_KEY } from './keys';

// What each of the site's couriers would charge to carry the order at the given weight; half a kilo when none is given
export function useOrderShippingEstimates(
  id: string | null,
  weightGrams?: number,
  options?: Omit<UseQueryOptions<OrderShippingEstimates, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OrderShippingEstimates, AxiosError>({
    queryKey: ORDER_SHIPPING_ESTIMATES_KEY(id ?? '', weightGrams),
    queryFn: () => getOrderShippingEstimates(id as string, weightGrams),
    enabled: !!id,
    placeholderData: keepPreviousData,
    ...options,
  });
}
