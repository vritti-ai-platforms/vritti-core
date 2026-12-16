import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { StockTransferActions } from '@/schemas/stock-transfers';
import { getStockTransferActions } from '@/services/purchasing-org/stock-transfers.service';
import { PO_STOCK_TRANSFER_ACTIONS_KEY } from './keys';

// The query for what the purchasing organization can do with a transfer, shared with useStockTransfer so both load
// together
export function stockTransferActionsQuery(id: string) {
  return queryOptions<StockTransferActions, AxiosError>({
    queryKey: PO_STOCK_TRANSFER_ACTIONS_KEY(id),
    queryFn: () => getStockTransferActions(id),
  });
}

// Fetches what the purchasing organization can do with a transfer now and why the rest is blocked
export function useStockTransferActions(id: string) {
  return useSuspenseQuery(stockTransferActionsQuery(id));
}
