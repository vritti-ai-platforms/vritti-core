import { useQuery } from '@tanstack/react-query';
import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { ValuationSettings } from '@/schemas/stock-valuation';
import { getValuationSettings } from '@/services/legal-entity/stock-valuation.service';
import { LE_VALUATION_SETTINGS_KEY } from './keys';

// Fetches how the legal entity values its stock; self-gates on the view permission
export function useValuationSettings() {
  const { available } = usePermission(LE_STOCK_VALUATION.view);
  return useQuery<ValuationSettings, AxiosError>({
    queryKey: LE_VALUATION_SETTINGS_KEY,
    queryFn: getValuationSettings,
    enabled: available,
  });
}
