import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransfersTableResponse, StockTransferView } from '@/schemas/stock-transfers';
import { getStockTransfersTable } from '@/services/site/stock-transfers.service';
import { STOCK_TRANSFERS_VIEW_TABLE_KEY } from './keys';

// Fetches the transfers coming into the site or going out of it; self-gates on the view permission
export function useStockTransfersTable(view: StockTransferView) {
  const { available } = usePermission(SITE_STOCK_TRANSFERS.view);
  return useQuery<StockTransfersTableResponse, AxiosError>({
    queryKey: STOCK_TRANSFERS_VIEW_TABLE_KEY(view),
    queryFn: () => getStockTransfersTable(view),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
