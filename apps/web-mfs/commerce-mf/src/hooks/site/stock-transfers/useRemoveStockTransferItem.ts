import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { StockTransferItemRef } from '@/schemas/stock-transfers';
import { removeStockTransferItem } from '@/services/site/stock-transfers.service';

// Removes an item from a draft transfer
export function useRemoveStockTransferItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, StockTransferItemRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, StockTransferItemRef>({
    ...options,
    mutationFn: removeStockTransferItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransferItems]);
      options?.onSuccess?.(...args);
    },
  });
}
