import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedStockTransfer, CreateStockTransferPayload } from '@/schemas/stock-transfers';
import { createStockTransfer } from '@/services/site/stock-transfers.service';

// Creates a draft transfer the site asks an internal supplier's site for
export function useCreateStockTransfer(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedStockTransfer>, AxiosError, CreateStockTransferPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedStockTransfer>, AxiosError, CreateStockTransferPayload>({
    ...options,
    mutationFn: createStockTransfer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransfers, Tables.documentCounters]);
      options?.onSuccess?.(...args);
    },
  });
}
