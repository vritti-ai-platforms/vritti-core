import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderPickList } from '@/schemas/orders';
import { getOrderPickList } from '@/services/site/orders.service';
import { ORDER_PICK_LIST_KEY } from './keys';

// What to pick for an order and where each item is stored
export function useOrderPickList(
  id: string | null,
  options?: Omit<UseQueryOptions<OrderPickList, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OrderPickList, AxiosError>({
    queryKey: ORDER_PICK_LIST_KEY(id ?? ''),
    queryFn: () => getOrderPickList(id as string),
    enabled: !!id,
    ...options,
  });
}
