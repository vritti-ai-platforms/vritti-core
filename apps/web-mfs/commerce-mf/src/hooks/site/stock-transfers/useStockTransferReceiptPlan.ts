import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { StockTransferReceiptPlanLine } from '@/schemas/stock-transfers';
import { getStockTransferReceiptPlan } from '@/services/site/stock-transfers.service';
import { STOCK_TRANSFER_RECEIPT_PLAN_KEY } from './keys';

// Fetches what is in transit to the site against a transfer
export function useStockTransferReceiptPlan(id: string) {
  return useSuspenseQuery<StockTransferReceiptPlanLine[], AxiosError>({
    queryKey: STOCK_TRANSFER_RECEIPT_PLAN_KEY(id),
    queryFn: () => getStockTransferReceiptPlan(id),
  });
}
