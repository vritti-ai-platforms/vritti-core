import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedStockTransferReceipt, WriteOffStockTransferPayload } from '@/schemas/stock-transfers';
import { writeOffStockTransfer } from '@/services/site/stock-transfers.service';

// Writes off stock in transit that will not arrive
export function useWriteOffStockTransfer(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedStockTransferReceipt>, AxiosError, WriteOffStockTransferPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedStockTransferReceipt>, AxiosError, WriteOffStockTransferPayload>({
    ...options,
    mutationFn: writeOffStockTransfer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.stockTransferReceipts,
        Tables.stockTransferReceiptLines,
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
