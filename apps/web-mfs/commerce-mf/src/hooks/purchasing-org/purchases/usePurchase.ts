import { usePrefetchQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { PurchaseDetail } from '@/schemas/purchases';
import { getPurchase } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_KEY } from './keys';
import { purchaseActionsQuery } from './usePurchaseActions';

// Fetches one purchase with its site, and starts loading its actions alongside so its buttons never wait on them
export function usePurchase(id: string) {
  usePrefetchQuery(purchaseActionsQuery(id));
  return useSuspenseQuery<PurchaseDetail, AxiosError>({
    queryKey: PURCHASE_KEY(id),
    queryFn: () => getPurchase(id),
  });
}
