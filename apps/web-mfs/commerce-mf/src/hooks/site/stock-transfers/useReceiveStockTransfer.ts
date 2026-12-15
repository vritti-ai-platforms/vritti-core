import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedStockTransferReceipt, ReceiveStockTransferPayload } from '@/schemas/stock-transfers';
import { receiveStockTransfer } from '@/services/site/stock-transfers.service';

// Receives stock in transit into the site's locations
export function useReceiveStockTransfer(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedStockTransferReceipt>, AxiosError, ReceiveStockTransferPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedStockTransferReceipt>, AxiosError, ReceiveStockTransferPayload>({
    ...options,
    mutationFn: receiveStockTransfer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.stockTransferReceipts,
        Tables.stockTransferReceiptLines,
        Tables.stockTransferItems,
        Tables.stockTransfers,
        Tables.inventoryItemQuants,
        Tables.inventoryItemQuantCosts,
        Tables.inventoryItemLedger,
        Tables.documentCounters,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
