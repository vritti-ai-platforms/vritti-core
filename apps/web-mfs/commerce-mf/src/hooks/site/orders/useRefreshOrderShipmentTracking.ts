import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderShipmentTracking } from '@/schemas/orders';
import { getOrderShipmentTracking } from '@/services/site/orders.service';

type Variables = { id: string; shipmentId: string };

// Asks the courier where the shipment stands when pressed, then reads the order and its shipping again
export function useRefreshOrderShipmentTracking(
  options?: Omit<UseMutationOptions<OrderShipmentTracking, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderShipmentTracking, AxiosError, Variables>({
    ...options,
    mutationFn: ({ id, shipmentId }) => getOrderShipmentTracking(id, shipmentId),
    onSuccess: (...args) => {
      // Reads the order again, since the courier's answer can move the shipment and the order with it
      invalidateWrites(queryClient, [Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
