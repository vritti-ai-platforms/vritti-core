import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { PurchaseActions } from '@/schemas/purchases';
import { getPurchaseActions } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ACTIONS_KEY } from './keys';

// The query for the actions a purchase offers, shared with usePurchase so both load together
export function purchaseActionsQuery(id: string) {
  return queryOptions<PurchaseActions, AxiosError>({
    queryKey: PURCHASE_ACTIONS_KEY(id),
    queryFn: () => getPurchaseActions(id),
  });
}

// Fetches the actions a purchase offers and why the others are blocked
export function usePurchaseActions(id: string) {
  return useSuspenseQuery(purchaseActionsQuery(id));
}
