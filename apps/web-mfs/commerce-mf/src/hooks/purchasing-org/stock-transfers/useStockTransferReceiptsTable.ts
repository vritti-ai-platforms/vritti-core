import { useQuery } from '@tanstack/react-query';
import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransferReceiptsTableResponse } from '@/schemas/stock-transfers';
import { getStockTransferReceiptsTable } from '@/services/purchasing-org/stock-transfers.service';
import { PO_STOCK_TRANSFER_RECEIPTS_TABLE_KEY } from './keys';

// Fetches the receipts and write-offs made against a transfer; self-gates on the view permission
export function useStockTransferReceiptsTable(id: string) {
  const { available } = usePermission(PO_STOCK_TRANSFERS.view);
  return useQuery<StockTransferReceiptsTableResponse, AxiosError>({
    queryKey: PO_STOCK_TRANSFER_RECEIPTS_TABLE_KEY(id),
    queryFn: () => getStockTransferReceiptsTable(id),
    enabled: !!id && available,
  });
}
