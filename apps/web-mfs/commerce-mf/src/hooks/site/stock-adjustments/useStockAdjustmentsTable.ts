import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockAdjustmentsTableResponse } from '@/schemas/stock-adjustments';
import { getStockAdjustmentsTable } from '@/services/site/stock-adjustments.service';
import { STOCK_ADJUSTMENTS_TABLE_KEY } from './keys';

// Fetches the site's stock adjustments; self-gates on the view permission
export function useStockAdjustmentsTable(
  options?: Omit<UseQueryOptions<StockAdjustmentsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(SITE_STOCK_ADJUSTMENTS.view);
  return useQuery<StockAdjustmentsTableResponse, AxiosError>({
    queryKey: [...STOCK_ADJUSTMENTS_TABLE_KEY],
    queryFn: getStockAdjustmentsTable,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
