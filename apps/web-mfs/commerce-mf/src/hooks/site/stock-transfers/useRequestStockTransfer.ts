import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';

import { requestStockTransfer } from '@/services/site/stock-transfers.service';

// Sends a draft transfer to the supplying site
export function useRequestStockTransfer(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: requestStockTransfer,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.stockTransfers]);
      options?.onSuccess?.(...args);
    },
  });
}
