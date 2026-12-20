import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OutboundDeliveryPickList, VerifyOutboundDeliveryPickPayload } from '@/schemas/outbound-deliveries';
import { verifyOutboundDeliveryPick } from '@/services/site/outbound-deliveries.service';

type Variables = { id: string } & VerifyOutboundDeliveryPickPayload;

export function useVerifyOutboundDeliveryPick(
  options?: Omit<UseMutationOptions<OutboundDeliveryPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryPickList, AxiosError, Variables>({
    ...options,
    mutationFn: verifyOutboundDeliveryPick,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.deliveryPackageItems, Tables.deliveryAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
