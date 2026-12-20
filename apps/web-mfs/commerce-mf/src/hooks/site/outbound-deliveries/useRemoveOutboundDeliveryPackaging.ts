import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryPickList } from '@/schemas/outbound-deliveries';
import { removeOutboundDeliveryPackaging } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_PICK_LIST_KEY } from './keys';

type Variables = { id: string; allocationId: string };

export function useRemoveOutboundDeliveryPackaging(
  options?: Omit<UseMutationOptions<OutboundDeliveryPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryPickList, AxiosError, Variables>({
    ...options,
    mutationFn: removeOutboundDeliveryPackaging,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_PICK_LIST_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
