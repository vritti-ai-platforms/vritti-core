import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetOrderTransportDocumentVars } from '@/schemas/orders';
import { setOrderTransportDocument } from '@/services/site/orders.service';

// Records the transport document a B2B order's next delivery travels with, and refreshes the order's readers
export function useSetOrderTransportDocument(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetOrderTransportDocumentVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, SetOrderTransportDocumentVars>({
    ...options,
    mutationFn: setOrderTransportDocument,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
