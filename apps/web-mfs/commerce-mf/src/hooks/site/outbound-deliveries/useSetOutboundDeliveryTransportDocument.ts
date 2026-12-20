import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetOutboundDeliveryTransportDocumentVars } from '@/schemas/outbound-deliveries';
import { setOutboundDeliveryTransportDocument } from '@/services/site/outbound-deliveries.service';

// Records the transport document a B2B delivery's next delivery travels with, and refreshes the delivery's readers
export function useSetOutboundDeliveryTransportDocument(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, SetOutboundDeliveryTransportDocumentVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, SetOutboundDeliveryTransportDocumentVars>({
    ...options,
    mutationFn: setOutboundDeliveryTransportDocument,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.outboundDeliveries]);
      options?.onSuccess?.(...args);
    },
  });
}
