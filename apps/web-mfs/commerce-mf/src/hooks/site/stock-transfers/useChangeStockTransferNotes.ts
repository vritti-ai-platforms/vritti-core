import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ChangeStockTransferNotesPayload } from '@/schemas/stock-transfers';
import { changeStockTransferNotes } from '@/services/site/stock-transfers.service';

// Changes the notes on a transfer the site receives
export function useChangeStockTransferNotes(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ChangeStockTransferNotesPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ChangeStockTransferNotesPayload>({
    ...options,
    mutationFn: changeStockTransferNotes,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransfers]);
      options?.onSuccess?.(...args);
    },
  });
}
