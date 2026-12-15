import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { StockTransferIssuePlan } from '@/schemas/stock-transfers';
import { getStockTransferIssuePlan } from '@/services/site/stock-transfers.service';
import { STOCK_TRANSFER_ISSUE_PLAN_KEY } from './keys';

// Fetches the supplying site's proposed batches for each open item and the document the issue makes
export function useStockTransferIssuePlan(id: string) {
  return useSuspenseQuery<StockTransferIssuePlan, AxiosError>({
    queryKey: STOCK_TRANSFER_ISSUE_PLAN_KEY(id),
    queryFn: () => getStockTransferIssuePlan(id),
  });
}
