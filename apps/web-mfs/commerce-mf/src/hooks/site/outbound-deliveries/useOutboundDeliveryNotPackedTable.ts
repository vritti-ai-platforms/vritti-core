import { useQuery } from '@tanstack/react-query';
import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryNotPackedTableResponse } from '@/schemas/outbound-deliveries';
import { getOutboundDeliveryNotPackedTable } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_NOT_PACKED_TABLE_KEY } from './keys';

// Fetches one page of the delivery's picks that still have stock to pack; the previous page stays up while the same
// delivery's next one loads
export function useOutboundDeliveryNotPackedTable(deliveryId: string) {
  const { available } = usePermission(SITE_OUTBOUND_DELIVERIES.view);
  const queryKey = OUTBOUND_DELIVERY_NOT_PACKED_TABLE_KEY(deliveryId);
  return useQuery<OutboundDeliveryNotPackedTableResponse, AxiosError>({
    queryKey,
    queryFn: () => getOutboundDeliveryNotPackedTable(deliveryId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.join() === queryKey.join() ? previous : undefined,
    enabled: !!deliveryId && available,
  });
}
