import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { MaterialReturn, OrderData, OrderShipmentStatus } from '@/schemas/orders';
import { updateOrderShipmentStatus } from '@/services/site/orders.service';
import { ORDER_KEY, ORDERS_TABLE_KEY } from './keys';

type Variables = { id: string; shipmentStatus: OrderShipmentStatus; materialReturns?: MaterialReturn[] };

export function useUpdateOrderShipmentStatus(
  options?: Omit<UseMutationOptions<OrderData, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderData, AxiosError, Variables>({
    ...options,
    mutationFn: updateOrderShipmentStatus,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: ORDERS_TABLE_KEY });
      queryClient.invalidateQueries({ queryKey: ORDER_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
