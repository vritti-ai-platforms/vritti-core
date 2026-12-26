import { useQuery } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PriceExclusionGroupsTableResponse } from '@/schemas/pricing';
import { getPriceExclusionGroupsTable } from '@/services/organization/pricing.service';
import { PRICE_EXCLUSION_GROUPS_TABLE_KEY } from './keys';

// Fetches the exclusion groups table; self-gates on the view permission
export function usePriceExclusionGroupsTable() {
  const { available } = usePermission(ORG_PRICING.exclusionGroups.view);
  return useQuery<PriceExclusionGroupsTableResponse, AxiosError>({
    queryKey: PRICE_EXCLUSION_GROUPS_TABLE_KEY,
    queryFn: getPriceExclusionGroupsTable,
    enabled: available,
  });
}
