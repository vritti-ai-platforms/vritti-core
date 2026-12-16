import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CancelStockTransferPayload } from '@/schemas/stock-transfers';
import { cancelStockTransfer } from '@/services/purchasing-org/stock-transfers.service';

// Cancels one of the purchasing organization's transfers, saving why; its allocations are open to order again
export function useCancelStockTransfer(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, CancelStockTransferPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, CancelStockTransferPayload>({
    ...options,
    mutationFn: cancelStockTransfer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransfers, Tables.stockTransferItems]);
      options?.onSuccess?.(...args);
    },
  });
}
