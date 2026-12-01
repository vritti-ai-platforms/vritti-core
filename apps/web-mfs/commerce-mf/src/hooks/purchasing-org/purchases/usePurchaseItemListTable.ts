import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseItemListTableResponse } from '@/schemas/purchases';
import { getPurchaseItemListTable } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ITEM_LIST_TABLE_KEY } from './keys';

// Fetches one page of the item list across Open purchases; self-gates on the view permission
export function usePurchaseItemListTable() {
  const { available } = usePermission(PO_PURCHASES.view);
  return useQuery<PurchaseItemListTableResponse, AxiosError>({
    queryKey: PURCHASE_ITEM_LIST_TABLE_KEY,
    queryFn: getPurchaseItemListTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
