import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransfersTableResponse } from '@/schemas/stock-transfers';
import { getStockTransfersTable } from '@/services/purchasing-org/stock-transfers.service';
import { PO_STOCK_TRANSFERS_TABLE_KEY } from './keys';

// Fetches the purchasing organization's transfers in the caller's purchasing groups; self-gates on the view permission
export function useStockTransfersTable() {
  const { available } = usePermission(PO_STOCK_TRANSFERS.view);
  return useQuery<StockTransfersTableResponse, AxiosError>({
    queryKey: PO_STOCK_TRANSFERS_TABLE_KEY,
    queryFn: getStockTransfersTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
