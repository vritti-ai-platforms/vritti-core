import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderShipmentLabels, OrderShipmentRef } from '@/schemas/orders';
import { getOrderShipmentLabels } from '@/services/site/orders.service';

// Fetches the shipment's labels from its courier when asked, since a label link is short-lived and never cached
export function useOrderShipmentLabels(
  options?: Omit<UseMutationOptions<OrderShipmentLabels, AxiosError, OrderShipmentRef>, 'mutationFn'>,
) {
  return useMutation<OrderShipmentLabels, AxiosError, OrderShipmentRef>({
    ...options,
    mutationFn: getOrderShipmentLabels,
  });
}
