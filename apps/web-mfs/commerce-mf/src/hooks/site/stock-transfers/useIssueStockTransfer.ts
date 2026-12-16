import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedStockTransferIssue, IssueStockTransferPayload } from '@/schemas/stock-transfers';
import { issueStockTransfer } from '@/services/site/stock-transfers.service';

// Issues the picked batches: they leave the supplying site and are in transit to the receiving one, under a delivery note or a tax invoice
export function useIssueStockTransfer(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedStockTransferIssue>, AxiosError, IssueStockTransferPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedStockTransferIssue>, AxiosError, IssueStockTransferPayload>({
    ...options,
    mutationFn: issueStockTransfer,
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
        Tables.salesInvoiceLines,
        Tables.documentCounters,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
