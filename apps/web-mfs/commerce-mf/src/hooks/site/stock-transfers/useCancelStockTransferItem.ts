import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CancelStockTransferItemPayload } from '@/schemas/stock-transfers';
import { cancelStockTransferItem } from '@/services/site/stock-transfers.service';

// Cancels what of a requested item is not issued yet; the transfer completes once nothing is left open
export function useCancelStockTransferItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, CancelStockTransferItemPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, CancelStockTransferItemPayload>({
    ...options,
    mutationFn: cancelStockTransferItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransferItems, Tables.stockTransfers]);
      options?.onSuccess?.(...args);
    },
  });
}
