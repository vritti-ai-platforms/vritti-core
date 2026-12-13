import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SiteItemCandidatesTableResponse } from '@/schemas/site-items';
import { getInventoryItemCandidatesTable } from '@/services/site/inventory-items.service';
import { INVENTORY_ITEM_CANDIDATES_TABLE_KEY } from './keys';

// Fetches one page of the organization's items the current site does not carry yet; self-gates on adding items to the
// site, the only thing the page listing them does
export function useInventoryItemCandidatesTable(
  options?: Omit<UseQueryOptions<SiteItemCandidatesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.setup.add);
  return useQuery<SiteItemCandidatesTableResponse, AxiosError>({
    queryKey: INVENTORY_ITEM_CANDIDATES_TABLE_KEY,
    queryFn: getInventoryItemCandidatesTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
