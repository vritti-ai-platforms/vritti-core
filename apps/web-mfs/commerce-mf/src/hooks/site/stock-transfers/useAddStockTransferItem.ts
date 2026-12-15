import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddStockTransferItemPayload, CreatedStockTransferItem } from '@/schemas/stock-transfers';
import { addStockTransferItem } from '@/services/site/stock-transfers.service';

// Adds an item to a draft transfer
export function useAddStockTransferItem(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedStockTransferItem>, AxiosError, AddStockTransferItemPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedStockTransferItem>, AxiosError, AddStockTransferItemPayload>({
    ...options,
    mutationFn: addStockTransferItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransferItems]);
      options?.onSuccess?.(...args);
    },
  });
}
