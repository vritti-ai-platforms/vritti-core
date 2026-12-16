import { usePrefetchQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { StockTransferDetail } from '@/schemas/stock-transfers';
import { getStockTransfer } from '@/services/purchasing-org/stock-transfers.service';
import { PO_STOCK_TRANSFER_KEY } from './keys';
import { stockTransferActionsQuery } from './useStockTransferActions';

// Fetches a transfer and starts loading its actions alongside so its buttons never wait on them
export function useStockTransfer(id: string) {
  usePrefetchQuery(stockTransferActionsQuery(id));
  return useSuspenseQuery<StockTransferDetail, AxiosError>({
    queryKey: PO_STOCK_TRANSFER_KEY(id),
    queryFn: () => getStockTransfer(id),
  });
}
