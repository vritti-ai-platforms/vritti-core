import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderShipmentLabelFileRef } from '@/schemas/orders';
import { getOrderShipmentLabelFile } from '@/services/site/orders.service';

// Fetches one package's label file when asked, since a courier's label link is short-lived and never cached
export function useOrderShipmentLabelFile(
  options?: Omit<UseMutationOptions<Blob, AxiosError, OrderShipmentLabelFileRef>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, OrderShipmentLabelFileRef>({
    ...options,
    mutationFn: getOrderShipmentLabelFile,
  });
}
