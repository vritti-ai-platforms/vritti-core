import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_STOCK_ADJUSTMENTS } from '@vritti/commerce-permissions/stock-adjustments';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockAdjustmentLineItemsTableResponse } from '@/schemas/stock-adjustments';
import { getStockAdjustmentLineItemsTable } from '@/services/site/stock-adjustments.service';
import { STOCK_ADJUSTMENT_LINE_ITEMS_TABLE_KEY } from './keys';

// Fetches a line's serials, idle without a line; self-gates on the view permission
export function useStockAdjustmentLineItemsTable(
  adjustmentId: string | null,
  lineId: string | null,
  options?: Omit<
    UseQueryOptions<StockAdjustmentLineItemsTableResponse, AxiosError>,
    'queryKey' | 'queryFn' | 'enabled'
  >,
) {
  const { available } = usePermission(SITE_STOCK_ADJUSTMENTS.view);
  return useQuery<StockAdjustmentLineItemsTableResponse, AxiosError>({
    queryKey: STOCK_ADJUSTMENT_LINE_ITEMS_TABLE_KEY(adjustmentId ?? '', lineId ?? ''),
    queryFn: () => getStockAdjustmentLineItemsTable(adjustmentId as string, lineId as string),
    ...options,
    enabled: !!adjustmentId && !!lineId && available,
  });
}
