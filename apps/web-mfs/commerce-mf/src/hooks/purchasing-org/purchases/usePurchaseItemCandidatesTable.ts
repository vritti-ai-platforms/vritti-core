import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseItemCandidatesTableResponse } from '@/schemas/purchases';
import { getPurchaseItemCandidatesTable } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ITEM_CANDIDATES_TABLE_KEY } from './keys';

// Fetches one page of the items a site of the purchasing organization carries that the purchase does not hold there
// yet; idle until a site is picked
export function usePurchaseItemCandidatesTable(id: string, siteId: string | undefined) {
  const { available } = usePermission(PO_PURCHASES.view);
  return useQuery<PurchaseItemCandidatesTableResponse, AxiosError>({
    queryKey: [...PURCHASE_ITEM_CANDIDATES_TABLE_KEY(id), siteId],
    queryFn: () => getPurchaseItemCandidatesTable(id, siteId ?? ''),
    placeholderData: keepPreviousData,
    enabled: available && !!siteId,
  });
}
