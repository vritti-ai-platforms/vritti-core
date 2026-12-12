import { useQuery } from '@tanstack/react-query';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { OrderNotPackedTableResponse } from '@/schemas/orders';
import { getOrderNotPackedTable } from '@/services/site/orders.service';
import { ORDER_NOT_PACKED_TABLE_KEY } from './keys';

// Fetches one page of the order's picks that still have stock to pack; the previous page stays up while the same
// order's next one loads
export function useOrderNotPackedTable(orderId: string) {
  const { available } = usePermission(SITE_ORDERS.view);
  const queryKey = ORDER_NOT_PACKED_TABLE_KEY(orderId);
  return useQuery<OrderNotPackedTableResponse, AxiosError>({
    queryKey,
    queryFn: () => getOrderNotPackedTable(orderId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.join() === queryKey.join() ? previous : undefined,
    enabled: !!orderId && available,
  });
}
