import { useQuery } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PricingSchemesTableResponse } from '@/schemas/pricing';
import { getPricingSchemesTable } from '@/services/organization/pricing.service';
import { PRICING_SCHEMES_TABLE_KEY } from './keys';

// Fetches the pricing schemes table; self-gates on the view permission
export function usePricingSchemesTable() {
  const { available } = usePermission(ORG_PRICING.schemes.view);
  return useQuery<PricingSchemesTableResponse, AxiosError>({
    queryKey: PRICING_SCHEMES_TABLE_KEY,
    queryFn: getPricingSchemesTable,
    enabled: available,
  });
}
