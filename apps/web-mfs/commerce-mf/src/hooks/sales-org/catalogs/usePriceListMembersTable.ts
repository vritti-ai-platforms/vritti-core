import { useQuery } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PriceListMembersTableResponse } from '@/schemas/catalogs';
import { getPriceListMembersTable } from '@/services/sales-org/catalogs.service';
import { SO_CATALOG_PRICE_LIST_MEMBERS_TABLE_KEY } from './keys';

// Fetches a catalog's price list members table; self-gates on the view permission
export function usePriceListMembersTable(catalogId: string) {
  const { available } = usePermission(SO_CATALOGS.priceListMembers.view);
  return useQuery<PriceListMembersTableResponse, AxiosError>({
    queryKey: SO_CATALOG_PRICE_LIST_MEMBERS_TABLE_KEY(catalogId),
    queryFn: () => getPriceListMembersTable(catalogId),
    enabled: available,
  });
}
