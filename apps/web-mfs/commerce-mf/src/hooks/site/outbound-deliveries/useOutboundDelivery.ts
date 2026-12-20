import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryDetail } from '@/schemas/outbound-deliveries';
import { getOutboundDelivery } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_KEY } from './keys';

// A delivery with its lines and the order or PO each is for
export function useOutboundDelivery(id: string) {
  return useSuspenseQuery<OutboundDeliveryDetail, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_KEY(id),
    queryFn: () => getOutboundDelivery(id),
  });
}
