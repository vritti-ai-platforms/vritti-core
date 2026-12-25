import { useQuery } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PriceElementsTableResponse } from '@/schemas/pricing';
import { getPriceElementsTable } from '@/services/organization/pricing.service';
import { PRICE_ELEMENTS_TABLE_KEY } from './keys';

// Fetches the price elements table; self-gates on the view permission
export function usePriceElementsTable() {
  const { available } = usePermission(ORG_PRICING.elements.view);
  return useQuery<PriceElementsTableResponse, AxiosError>({
    queryKey: PRICE_ELEMENTS_TABLE_KEY,
    queryFn: getPriceElementsTable,
    enabled: available,
  });
}
