import { useQuery } from '@tanstack/react-query';
import { SITE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseOrderDeliveryCosts } from '@/schemas/delivery-costs';
import { getPurchaseOrderDeliveryCosts } from '@/services/site/purchase-orders.service';
import { PURCHASE_ORDER_DELIVERY_COSTS_KEY } from './keys';

// Fetches a purchase order's freight, insurance and customs; self-gates on the view permission
export function usePurchaseOrderDeliveryCosts(id: string) {
  const { available } = usePermission(SITE_PURCHASE_ORDERS.view);
  return useQuery<PurchaseOrderDeliveryCosts, AxiosError>({
    queryKey: PURCHASE_ORDER_DELIVERY_COSTS_KEY(id),
    queryFn: () => getPurchaseOrderDeliveryCosts(id),
    enabled: available,
  });
}
