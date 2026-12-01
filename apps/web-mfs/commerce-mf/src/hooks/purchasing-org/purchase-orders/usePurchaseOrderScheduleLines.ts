import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { PO_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseOrderScheduleLine } from '@/schemas/purchase-orders';
import { getPurchaseOrderScheduleLines } from '@/services/purchasing-org/purchase-orders.service';
import { PURCHASE_ORDER_SCHEDULE_LINES_KEY } from './keys';

// Fetches the schedule lines of a purchase order line with their purchases and fill; self-gates on the view permission
export function usePurchaseOrderScheduleLines(
  id: string,
  itemId: string,
  options?: Omit<UseQueryOptions<PurchaseOrderScheduleLine[], AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(PO_PURCHASE_ORDERS.view);
  return useQuery<PurchaseOrderScheduleLine[], AxiosError>({
    queryKey: PURCHASE_ORDER_SCHEDULE_LINES_KEY(id, itemId),
    queryFn: () => getPurchaseOrderScheduleLines({ id, itemId }),
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
