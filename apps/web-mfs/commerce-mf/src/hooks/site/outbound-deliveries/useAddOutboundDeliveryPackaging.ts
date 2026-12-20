import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OutboundDeliveryPickList } from '@/schemas/outbound-deliveries';
import { addOutboundDeliveryPackaging } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_PICK_LIST_KEY } from './keys';

type Variables = { id: string; inventoryItemId: string; quantity: number };

export function useAddOutboundDeliveryPackaging(
  options?: Omit<UseMutationOptions<OutboundDeliveryPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryPickList, AxiosError, Variables>({
    ...options,
    mutationFn: addOutboundDeliveryPackaging,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_PICK_LIST_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
