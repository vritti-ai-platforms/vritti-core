import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryTransportDocument } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryTransportDocument } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_TRANSPORT_DOCUMENT_KEY } from './keys';

// The transport document a B2B delivery's next delivery travels with, and whether its rule asks for one
export function useOutboundDeliveryTransportDocument(
  id: string,
  options?: Omit<UseQueryOptions<OutboundDeliveryTransportDocument | null, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<OutboundDeliveryTransportDocument | null, AxiosError>({
    queryKey: OUTBOUND_DELIVERY_TRANSPORT_DOCUMENT_KEY(id),
    queryFn: () => getOutboundDeliveryTransportDocument(id),
    ...options,
  });
}
