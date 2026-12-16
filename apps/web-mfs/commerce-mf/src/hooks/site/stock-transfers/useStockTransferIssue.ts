import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { StockTransferIssueDetail } from '@/schemas/stock-transfers';
import { getStockTransferIssue } from '@/services/site/stock-transfers.service';
import { STOCK_TRANSFER_ISSUE_KEY } from './keys';

// Fetches one issue with its batches and transport document
export function useStockTransferIssue(issueId: string) {
  return useSuspenseQuery<StockTransferIssueDetail, AxiosError>({
    queryKey: STOCK_TRANSFER_ISSUE_KEY(issueId),
    queryFn: () => getStockTransferIssue(issueId),
  });
}
