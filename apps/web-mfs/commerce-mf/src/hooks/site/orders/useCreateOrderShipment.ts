import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateOrderShipmentVars, OrderShipment } from '@/schemas/orders';
import { createOrderShipment } from '@/services/site/orders.service';
import { ORDER_SHIPPING_KEY } from './keys';

export function useCreateOrderShipment(
  options?: Omit<UseMutationOptions<OrderShipment, AxiosError, CreateOrderShipmentVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderShipment, AxiosError, CreateOrderShipmentVars>({
    ...options,
    mutationFn: createOrderShipment,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: ORDER_SHIPPING_KEY(variables.id) });
      // The booking moves the order between Shipment pending and Ready for pickup
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
