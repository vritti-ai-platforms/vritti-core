import { useQuery } from '@tanstack/react-query';
import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { ValuationRunItemsTableResponse } from '@/schemas/stock-valuation';
import { getValuationRunItemsTable } from '@/services/legal-entity/stock-valuation.service';
import { valuationRunItemsTableKey } from './keys';

// Fetches what a run valued, item by item; self-gates on the view permission
export function useValuationRunItemsTable(id: string) {
  const { available } = usePermission(LE_STOCK_VALUATION.view);
  return useQuery<ValuationRunItemsTableResponse, AxiosError>({
    queryKey: valuationRunItemsTableKey(id),
    queryFn: () => getValuationRunItemsTable(id),
    enabled: available,
  });
}
