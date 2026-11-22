import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseItemCandidatesTableResponse } from '@/schemas/purchases';
import { getPurchaseItemCandidatesTable } from '@/services/legal-entity/purchases.service';
import { PURCHASE_ITEM_CANDIDATES_TABLE_KEY } from './keys';

// Fetches one page of the items the purchase's site carries that it does not hold yet; self-gates on bulk add
export function usePurchaseItemCandidatesTable(id: string) {
  const { available } = usePermission(LE_PURCHASES.items.bulkAdd);
  return useQuery<PurchaseItemCandidatesTableResponse, AxiosError>({
    queryKey: PURCHASE_ITEM_CANDIDATES_TABLE_KEY(id),
    queryFn: () => getPurchaseItemCandidatesTable(id),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
