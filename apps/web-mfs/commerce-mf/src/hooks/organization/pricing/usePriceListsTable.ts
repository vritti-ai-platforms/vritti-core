import { useQuery } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PriceListsTableResponse } from '@/schemas/pricing';
import { getPriceListsTable } from '@/services/organization/pricing.service';
import { PRICE_LISTS_TABLE_KEY } from './keys';

// Fetches the price lists table; self-gates on the view permission
export function usePriceListsTable() {
  const { available } = usePermission(ORG_PRICING.priceLists.view);
  return useQuery<PriceListsTableResponse, AxiosError>({
    queryKey: PRICE_LISTS_TABLE_KEY,
    queryFn: getPriceListsTable,
    enabled: available,
  });
}
