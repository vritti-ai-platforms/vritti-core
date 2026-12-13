import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockAdjustmentLinesTableResponse } from '@/schemas/stock-adjustments';
import { getStockAdjustmentLinesByLotTable } from '@/services/site/stock-adjustments.service';
import { STOCK_ADJUSTMENT_LINES_BY_LOT_TABLE_KEY } from './keys';

// Fetches a lot's lines, idle without a lot; self-gates on the view permission
export function useStockAdjustmentLinesByLotTable(
  adjustmentId: string | null,
  lotId: string | null,
  options?: Omit<UseQueryOptions<StockAdjustmentLinesTableResponse, AxiosError>, 'queryKey' | 'queryFn' | 'enabled'>,
) {
  const { available } = usePermission(SITE_STOCK_ADJUSTMENTS.view);
  return useQuery<StockAdjustmentLinesTableResponse, AxiosError>({
    queryKey: STOCK_ADJUSTMENT_LINES_BY_LOT_TABLE_KEY(adjustmentId ?? '', lotId ?? ''),
    queryFn: () => getStockAdjustmentLinesByLotTable(adjustmentId as string, lotId as string),
    ...options,
    enabled: !!adjustmentId && !!lotId && available,
  });
}
