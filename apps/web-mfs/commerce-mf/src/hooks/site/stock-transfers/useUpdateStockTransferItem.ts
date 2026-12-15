import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateStockTransferItemPayload } from '@/schemas/stock-transfers';
import { updateStockTransferItem } from '@/services/site/stock-transfers.service';

// Changes a draft transfer item's unit, quantity or needed-by date
export function useUpdateStockTransferItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdateStockTransferItemPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdateStockTransferItemPayload>({
    ...options,
    mutationFn: updateStockTransferItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransferItems]);
      options?.onSuccess?.(...args);
    },
  });
}
