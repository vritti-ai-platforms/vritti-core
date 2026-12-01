import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderShipment } from '@/schemas/orders';
import { cancelOrderShipment } from '@/services/site/orders.service';
import { ORDER_SHIPPING_KEY } from './keys';

type Variables = { id: string; shipmentId: string };

export function useCancelOrderShipment(
  options?: Omit<UseMutationOptions<OrderShipment, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderShipment, AxiosError, Variables>({
    ...options,
    mutationFn: cancelOrderShipment,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: ORDER_SHIPPING_KEY(variables.id) });
      // The booking moves the order between Shipment pending and Ready for pickup
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
