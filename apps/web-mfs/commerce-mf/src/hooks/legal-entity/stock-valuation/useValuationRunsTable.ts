import { useQuery } from '@tanstack/react-query';
import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { ValuationRunsTableResponse } from '@/schemas/stock-valuation';
import { getValuationRunsTable } from '@/services/legal-entity/stock-valuation.service';
import { LE_VALUATION_RUNS_TABLE_KEY } from './keys';

// Fetches the legal entity's valuation runs table; self-gates on the view permission
export function useValuationRunsTable() {
  const { available } = usePermission(LE_STOCK_VALUATION.view);
  return useQuery<ValuationRunsTableResponse, AxiosError>({
    queryKey: LE_VALUATION_RUNS_TABLE_KEY,
    queryFn: getValuationRunsTable,
    enabled: available,
  });
}
