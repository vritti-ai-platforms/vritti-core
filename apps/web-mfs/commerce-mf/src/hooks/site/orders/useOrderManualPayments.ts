import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { OrderManualPayment } from '@/schemas/orders';
import { getOrderManualPayments } from '@/services/site/orders.service';
import { ORDER_MANUAL_PAYMENTS_KEY } from './keys';

// The payments staff recorded against an order by hand. The endpoint is guarded by the payments view code, so the
// hook gates itself on it
export function useOrderManualPayments(
  id: string,
  options?: Omit<UseQueryOptions<OrderManualPayment[], AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  const { available } = usePermission(SITE_ORDERS.payments.view);
  return useQuery<OrderManualPayment[], AxiosError>({
    queryKey: ORDER_MANUAL_PAYMENTS_KEY(id),
    queryFn: () => getOrderManualPayments(id),
    enabled: available,
    ...options,
  });
}
