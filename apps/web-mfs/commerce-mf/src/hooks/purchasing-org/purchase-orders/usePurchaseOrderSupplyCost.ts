import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { PO_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseOrderSupplyCost } from '@/schemas/purchase-orders';
import { getPurchaseOrderSupplyCost } from '@/services/purchasing-org/purchase-orders.service';
import { PURCHASE_ORDER_SUPPLY_COST_KEY } from './keys';

// Fetches what a purchase order's goods cost the site of ours that supplies them; self-gates on the view permission
export function usePurchaseOrderSupplyCost(
  id: string,
  options?: Omit<UseQueryOptions<PurchaseOrderSupplyCost, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(PO_PURCHASE_ORDERS.view);
  return useQuery<PurchaseOrderSupplyCost, AxiosError>({
    queryKey: PURCHASE_ORDER_SUPPLY_COST_KEY(id),
    queryFn: () => getPurchaseOrderSupplyCost(id),
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
