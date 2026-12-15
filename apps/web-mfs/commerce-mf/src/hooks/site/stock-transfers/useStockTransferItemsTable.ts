import { useQuery } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransferItemsTableResponse } from '@/schemas/stock-transfers';
import { getStockTransferItemsTable } from '@/services/site/stock-transfers.service';
import { STOCK_TRANSFER_ITEMS_TABLE_KEY } from './keys';

// Fetches a transfer's items with how much of each is issued, in transit, received and left; self-gates on the view permission
export function useStockTransferItemsTable(id: string) {
  const { available } = usePermission(SITE_STOCK_TRANSFERS.view);
  return useQuery<StockTransferItemsTableResponse, AxiosError>({
    queryKey: STOCK_TRANSFER_ITEMS_TABLE_KEY(id),
    queryFn: () => getStockTransferItemsTable(id),
    enabled: available,
  });
}
