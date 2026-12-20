import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryCounts } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryCounts } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_COUNTS_KEY } from './keys';

// How many of the site's deliveries stand on each tab
export function useOutboundDeliveryCounts() {
  return useQuery<OutboundDeliveryCounts, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_COUNTS_KEY,
    queryFn: getOutboundDeliveryCounts,
  });
}
