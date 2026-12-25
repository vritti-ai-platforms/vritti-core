import { useQuery } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PriceSearchSequencesTableResponse } from '@/schemas/pricing';
import { getPriceSearchSequencesTable } from '@/services/organization/pricing.service';
import { PRICE_SEARCH_SEQUENCES_TABLE_KEY } from './keys';

// Fetches the search sequences table; self-gates on the view permission
export function usePriceSearchSequencesTable() {
  const { available } = usePermission(ORG_PRICING.searchSequences.view);
  return useQuery<PriceSearchSequencesTableResponse, AxiosError>({
    queryKey: PRICE_SEARCH_SEQUENCES_TABLE_KEY,
    queryFn: getPriceSearchSequencesTable,
    enabled: available,
  });
}
