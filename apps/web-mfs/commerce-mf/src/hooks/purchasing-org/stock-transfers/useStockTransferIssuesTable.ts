import { useQuery } from '@tanstack/react-query';
import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { StockTransferIssuesTableResponse } from '@/schemas/stock-transfers';
import { getStockTransferIssuesTable } from '@/services/purchasing-org/stock-transfers.service';
import { PO_STOCK_TRANSFER_ISSUES_TABLE_KEY } from './keys';

// Fetches the issues made against a transfer; self-gates on the view permission
export function useStockTransferIssuesTable(id: string) {
  const { available } = usePermission(PO_STOCK_TRANSFERS.view);
  return useQuery<StockTransferIssuesTableResponse, AxiosError>({
    queryKey: PO_STOCK_TRANSFER_ISSUES_TABLE_KEY(id),
    queryFn: () => getStockTransferIssuesTable(id),
    enabled: !!id && available,
  });
}
