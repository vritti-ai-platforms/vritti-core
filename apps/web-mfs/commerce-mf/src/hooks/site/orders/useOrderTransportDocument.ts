import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderTransportDocument } from '@/schemas/orders';
import { getOrderTransportDocument } from '@/services/site/orders.service';
import { ORDER_TRANSPORT_DOCUMENT_KEY } from './keys';

// The transport document a B2B order's next delivery travels with, and whether its rule asks for one
export function useOrderTransportDocument(
  id: string,
  options?: Omit<UseQueryOptions<OrderTransportDocument | null, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<OrderTransportDocument | null, AxiosError>({
    queryKey: ORDER_TRANSPORT_DOCUMENT_KEY(id),
    queryFn: () => getOrderTransportDocument(id),
    ...options,
  });
}
