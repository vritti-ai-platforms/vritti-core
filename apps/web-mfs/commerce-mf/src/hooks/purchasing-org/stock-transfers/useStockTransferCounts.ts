import { useQuery } from '@tanstack/react-query';
import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransferCounts } from '@/schemas/stock-transfers';
import { getStockTransferCounts } from '@/services/purchasing-org/stock-transfers.service';
import { PO_STOCK_TRANSFER_COUNTS_KEY } from './keys';

// Fetches the transfer's tab counts; self-gates on the view permission
export function useStockTransferCounts(id: string) {
  const { available } = usePermission(PO_STOCK_TRANSFERS.view);
  return useQuery<StockTransferCounts, AxiosError>({
    queryKey: PO_STOCK_TRANSFER_COUNTS_KEY(id),
    queryFn: () => getStockTransferCounts(id),
    enabled: !!id && available,
  });
}
