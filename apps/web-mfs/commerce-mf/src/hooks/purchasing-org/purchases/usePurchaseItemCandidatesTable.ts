import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseItemCandidatesTableResponse } from '@/schemas/purchases';
import { getPurchaseItemCandidatesTable } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ITEM_CANDIDATES_TABLE_KEY } from './keys';

// Fetches one page of the items the site picked in the table context carries that the purchase does not hold there yet;
// the page is empty until a site is picked
export function usePurchaseItemCandidatesTable(id: string) {
  const { available } = usePermission(PO_PURCHASES.view);
  return useQuery<PurchaseItemCandidatesTableResponse, AxiosError>({
    queryKey: PURCHASE_ITEM_CANDIDATES_TABLE_KEY(id),
    queryFn: () => getPurchaseItemCandidatesTable(id),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
