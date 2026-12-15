import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';

import { deleteStockTransfer } from '@/services/site/stock-transfers.service';

// Deletes a draft transfer
export function useDeleteStockTransfer(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteStockTransfer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransfers, Tables.stockTransferItems]);
      options?.onSuccess?.(...args);
    },
  });
}
