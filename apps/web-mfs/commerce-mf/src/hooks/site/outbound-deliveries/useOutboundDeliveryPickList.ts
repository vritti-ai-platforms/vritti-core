import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryPickList } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryPickList } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_PICK_LIST_KEY } from './keys';

// What to pick for a delivery and where each item is stored
export function useOutboundDeliveryPickList(
  id: string | null,
  options?: Omit<UseQueryOptions<OutboundDeliveryPickList, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  return useQuery<OutboundDeliveryPickList, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_PICK_LIST_KEY(id ?? ''),
    queryFn: () => getOutboundDeliveryPickList(id as string),
    enabled: !!id,
    ...options,
  });
}
