import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveriesTableResponse } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveriesTable } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERIES_TABLE_KEY } from './keys';

export function useOutboundDeliveriesTable(
  options?: Omit<UseQueryOptions<OutboundDeliveriesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<OutboundDeliveriesTableResponse, AxiosError>({
    queryKey: OUTBOUND_DELIVERIES_TABLE_KEY,
    queryFn: getOutboundDeliveriesTable,
    ...options,
  });
}
