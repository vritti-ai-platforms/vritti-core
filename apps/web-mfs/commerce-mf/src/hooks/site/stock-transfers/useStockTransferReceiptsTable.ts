import { useQuery } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransferReceiptsTableResponse } from '@/schemas/stock-transfers';
import { getStockTransferReceiptsTable } from '@/services/site/stock-transfers.service';
import { STOCK_TRANSFER_RECEIPTS_TABLE_KEY } from './keys';

// Fetches the receipts posted against a transfer; self-gates on the view permission
export function useStockTransferReceiptsTable(id: string) {
  const { available } = usePermission(SITE_STOCK_TRANSFERS.view);
  return useQuery<StockTransferReceiptsTableResponse, AxiosError>({
    queryKey: STOCK_TRANSFER_RECEIPTS_TABLE_KEY(id),
    queryFn: () => getStockTransferReceiptsTable(id),
    enabled: available,
  });
}
