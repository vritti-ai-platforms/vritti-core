import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type {
  MaterialReturn,
  OutboundDeliveryData,
  OutboundDeliveryShipmentStatus,
} from '@/schemas/outbound-deliveries';
import { updateOutboundDeliveryShipmentStatus } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERIES_TABLE_KEY, OUTBOUND_DELIVERY_KEY } from './keys';

type Variables = { id: string; shipmentStatus: OutboundDeliveryShipmentStatus; materialReturns?: MaterialReturn[] };

export function useUpdateOutboundDeliveryShipmentStatus(
  options?: Omit<UseMutationOptions<OutboundDeliveryData, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryData, AxiosError, Variables>({
    ...options,
    mutationFn: updateOutboundDeliveryShipmentStatus,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERIES_TABLE_KEY });
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
