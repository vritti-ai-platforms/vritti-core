import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReverseStockTransferIssuePayload } from '@/schemas/stock-transfers';
import { reverseStockTransferIssue } from '@/services/site/stock-transfers.service';

// Takes back an issue nothing of which has arrived: stock returns to the supplying site and its invoice is credited
export function useReverseStockTransferIssue(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReverseStockTransferIssuePayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ReverseStockTransferIssuePayload>({
    ...options,
    mutationFn: reverseStockTransferIssue,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.stockTransferIssues,
        Tables.stockTransferIssueLines,
        Tables.stockTransferItems,
        Tables.stockTransfers,
        Tables.inventoryItemQuants,
        Tables.inventoryItemQuantCosts,
        Tables.inventoryItemLedger,
        Tables.salesInvoices,
        Tables.supplierBilling,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
