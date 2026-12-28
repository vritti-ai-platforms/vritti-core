import { skipToken, useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseItemOrderMultiple } from '@/schemas/purchases';
import { getPurchaseItemOrderMultiples } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ITEM_ORDER_MULTIPLES_KEY } from './keys';

// Fetches the step a supplier sells a purchase item in at its site, per unit, once a supplier is picked; self-gates on
// the view permission
export function usePurchaseItemOrderMultiples(id: string, itemId: string, supplierId: string | undefined) {
  const { available } = usePermission(PO_PURCHASES.view);
  return useQuery<PurchaseItemOrderMultiple[], AxiosError>({
    queryKey: PURCHASE_ITEM_ORDER_MULTIPLES_KEY(id, itemId, supplierId),
    queryFn: supplierId ? () => getPurchaseItemOrderMultiples(id, itemId, supplierId) : skipToken,
    enabled: available,
  });
}
