import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { ItemSiteSourcingTableResponse } from '@/schemas/purchases';
import { getItemSourcingTable } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ITEM_SOURCING_TABLE_KEY } from './keys';

// Fetches one page of the items the purchasing organization's sites carry with how each site sources them; self-gates on
// the settings permission
export function useItemSourcingTable() {
  const { available } = usePermission(PO_PURCHASES.settings.view);
  return useQuery<ItemSiteSourcingTableResponse, AxiosError>({
    queryKey: PURCHASE_ITEM_SOURCING_TABLE_KEY,
    queryFn: getItemSourcingTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
