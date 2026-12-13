import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockAdjustmentLinesTableResponse } from '@/schemas/stock-adjustments';
import { getStockAdjustmentLinesTable } from '@/services/site/stock-adjustments.service';
import { STOCK_ADJUSTMENT_LINES_TABLE_KEY } from './keys';

// Fetches an adjustment's lines, idle without an adjustment; self-gates on the view permission
export function useStockAdjustmentLinesTable(
  adjustmentId: string | null,
  options?: Omit<UseQueryOptions<StockAdjustmentLinesTableResponse, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  const { available } = usePermission(SITE_STOCK_ADJUSTMENTS.view);
  return useQuery<StockAdjustmentLinesTableResponse, AxiosError>({
    queryKey: STOCK_ADJUSTMENT_LINES_TABLE_KEY(adjustmentId ?? ''),
    queryFn: () => getStockAdjustmentLinesTable(adjustmentId as string),
    ...options,
    enabled: !!adjustmentId && available,
  });
}
