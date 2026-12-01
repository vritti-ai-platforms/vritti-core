import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { PurchaseOrderDetail } from '@/schemas/purchase-orders';
import { getPurchaseOrder } from '@/services/purchasing-org/purchase-orders.service';
import { PURCHASE_ORDER_KEY } from './keys';

// Fetches one purchase order
export function usePurchaseOrder(id: string) {
  return useSuspenseQuery<PurchaseOrderDetail, AxiosError>({
    queryKey: PURCHASE_ORDER_KEY(id),
    queryFn: () => getPurchaseOrder(id),
  });
}
